import AppKit
import UniformTypeIdentifiers
import WebKit

/// A window showing the app's pages.
@MainActor
final class BrowserWindow: NSWindowController, NSWindowDelegate, NSToolbarDelegate, NSMenuItemValidation,
  WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
  let webView: WKWebView
  private unowned let shell: Shell
  let findBar: FindBar
  private let historyButtons = NSSegmentedControl(
    images: ["chevron.left", "chevron.right"].map { NSImage(systemSymbolName: $0, accessibilityDescription: nil)! },
    trackingMode: .momentary, target: nil, action: nil)
  private var observations: [NSKeyValueObservation] = []

  init(shell: Shell, path: String) {
    self.shell = shell
    let configuration = WKWebViewConfiguration()
    configuration.setURLSchemeHandler(shell.server, forURLScheme: shell.profile.scheme)
    configuration.websiteDataStore = shell.dataStore
    configuration.preferences.isElementFullscreenEnabled = true
    configuration.preferences.tabFocusesLinks = true
    // Pyodide and webR choose their code path from the browser's name.
    configuration.applicationNameForUserAgent = "Version/\(ProcessInfo.processInfo.operatingSystemVersion.majorVersion).0 Safari/605.1.15"
    if let block = shell.networkBlock { configuration.userContentController.add(block) }
    webView = WKWebView(frame: NSRect(origin: .zero, size: shell.profile.windowSize), configuration: configuration)
    findBar = FindBar(webView: webView)

    let window = NSWindow(
      contentRect: NSRect(origin: .zero, size: shell.profile.windowSize),
      styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    super.init(window: window)

    webView.configuration.userContentController.add(self, name: "shell")
    installPageScript(saved: shell.saves.contents)
    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.allowsBackForwardNavigationGestures = true
    webView.allowsMagnification = true
    webView.pageZoom = shell.zoom

    window.contentView = webView
    window.contentMinSize = NSSize(width: 480, height: 420)
    window.title = shell.profile.name
    window.titlebarAppearsTransparent = true
    window.tabbingMode = shell.profile.allowsManyWindows ? .automatic : .disallowed
    window.appearance = shell.profile.appearance.flatMap(NSAppearance.init(named:))
    window.toolbarStyle = .unifiedCompact
    let toolbar = NSToolbar(identifier: "main")
    toolbar.delegate = self // Before the window has it, or it stays empty.
    toolbar.displayMode = .iconOnly
    window.toolbar = toolbar
    window.addTitlebarAccessoryViewController(findBar)
    window.delegate = self
    window.center()
    if shell.windows.isEmpty { windowFrameAutosaveName = "main" }
    // A web view is white until its page has painted. Without that white, the page's colors from last time show.
    if webView.responds(to: NSSelectorFromString("_setDrawsBackground:")) { webView.setValue(false, forKey: "drawsBackground") }
    if let look = shell.settings.stringArray(forKey: Self.lastLook), look.count == 2 { matchPage(theme: look[0], background: look[1]) }

    observations = [
      webView.observe(\.title) { [weak self] _, _ in MainActor.assumeIsolated { self?.showTitle() } },
      webView.observe(\.canGoBack, options: .initial) { [weak self] view, _ in MainActor.assumeIsolated { self?.historyButtons.setEnabled(view.canGoBack, forSegment: 0) } },
      webView.observe(\.canGoForward, options: .initial) { [weak self] view, _ in MainActor.assumeIsolated { self?.historyButtons.setEnabled(view.canGoForward, forSegment: 1) } },
    ]
    #if SELFTEST
    SelfTest.prepare(webView)
    #endif
    go(to: path)
  }

  required init?(coder: NSCoder) { fatalError("BrowserWindow is created in code") }

  private func showTitle() {
    let title = webView.title ?? ""
    window?.title = title.isEmpty ? shell.profile.name : title
  }

  private func installPageScript(saved: SaveFile.Contents?) {
    let controller = webView.configuration.userContentController
    controller.removeAllUserScripts()
    let source = PageScript.source(savedKeys: shell.profile.savedKeys, saved: saved)
    controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    #if SELFTEST
    controller.addUserScript(SelfTest.recorder)
    #endif
  }

  /// The address asked for while a page was loading. A reload that is under way brings its old address back.
  private var requested: URL?

  func go(to path: String) {
    let url = shell.profile.url(path)
    requested = webView.isLoading ? url : nil
    webView.load(URLRequest(url: url))
  }

  /// Reloads the page with the save file's values, after a restore.
  func reloadSavedWork() {
    installPageScript(saved: shell.saves.contents)
    webView.reload()
  }

  // MARK: Messages from PageScript

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == shell.profile.scheme,
          let body = message.body as? [String: Any], let kind = body["kind"] as? String else { return }
    let revision = (body["revision"] as? NSNumber)?.intValue ?? 0
    switch kind {
    case "set":
      if let key = body["key"] as? String { shell.saves.set(key, to: body["value"] as? String, revision: revision) }
    case "merge":
      if let values = body["values"] as? [String: String] { shell.saves.merge(values, revision: revision) }
    case "print":
      printPage(nil)
    case "look":
      let look = [body["theme"] as? String ?? "", body["background"] as? String ?? ""]
      matchPage(theme: look[0], background: look[1])
      shell.settings.set(look, forKey: Self.lastLook)
    default:
      break
    }
  }

  private static let lastLook = "LastLook"

  private func matchPage(theme: String, background: String) {
    if shell.profile.appearance == nil {
      window?.appearance = theme == "dark" ? NSAppearance(named: .darkAqua) : theme == "light" ? NSAppearance(named: .aqua) : nil
    }
    // CSS reports colors as rgb(r, g, b) or rgba(r, g, b, a).
    let parts = background.matches(of: /[\d.]+/).compactMap { Double($0.output) }
    guard parts.count >= 3, parts.count == 3 || parts[3] == 1 else { return }
    let color = NSColor(srgbRed: parts[0] / 255, green: parts[1] / 255, blue: parts[2] / 255, alpha: 1)
    window?.backgroundColor = color
    webView.underPageBackgroundColor = color
  }

  // MARK: Navigation

  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
    guard let url = action.request.url else { return .cancel }
    if action.shouldPerformDownload { return .download }
    if url.scheme == shell.profile.scheme {
      if shell.profile.allowsManyWindows, action.navigationType == .linkActivated, action.modifierFlags.contains(.command) {
        shell.openWindow(at: url)
        return .cancel
      }
      return .allow
    }
    // Links to websites open in the browser, and only when the user clicks one.
    if ["https", "http", "mailto"].contains(url.scheme), action.navigationType == .linkActivated { shell.openInBrowser(url) }
    return .cancel
  }

  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url, url.scheme == shell.profile.scheme { shell.openWindow(at: url) }
    return nil
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    // The first page has taken over the saved values. Later pages find them in localStorage.
    installPageScript(saved: nil)
    if let requested, webView.url != requested { webView.load(URLRequest(url: requested)) }
    requested = nil
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    installPageScript(saved: shell.saves.contents)
    webView.reload()
  }

  // MARK: Files

  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo) async -> [URL]? {
    guard let window else { return nil }
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = parameters.allowsDirectories
    return await shell.ask(panel, in: window).map { [$0] + panel.urls.dropFirst() }
  }

  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }

  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String) async -> URL? {
    guard let window else { return nil }
    let panel = NSSavePanel()
    panel.nameFieldStringValue = suggestedFilename
    guard let url = await shell.ask(panel, in: window) else { return nil }
    // WebKit does not overwrite files, and the panel has already asked about replacing one.
    try? FileManager.default.removeItem(at: url)
    return url
  }

  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
    guard (error as NSError).code != NSURLErrorCancelled else { return }
    shell.show(error, title: "The file could not be saved", in: window)
  }

  // MARK: Menu commands

  @objc func printPage(_ sender: Any?) {
    guard let window else { return }
    printOperation().runModal(for: window, delegate: nil, didRun: nil, contextInfo: nil)
  }

  func printOperation() -> NSPrintOperation {
    let info = NSPrintInfo.shared.copy() as! NSPrintInfo
    (info.topMargin, info.bottomMargin, info.leftMargin, info.rightMargin) = (36, 36, 36, 36)
    let operation = webView.printOperation(with: info)
    operation.view?.frame = webView.bounds // WebKit's print view starts out empty.
    operation.jobTitle = window?.title
    return operation
  }

  @objc func openFindBar(_ sender: Any?) { findBar.open() }
  @objc func findNext(_ sender: Any?) { findBar.findNext() }
  @objc func findPrevious(_ sender: Any?) { findBar.findPrevious() }
  @objc func reloadPage(_ sender: Any?) { webView.reload() }
  @objc func goBack(_ sender: Any?) { webView.goBack() }
  @objc func goForward(_ sender: Any?) { webView.goForward() }
  @objc func zoomIn(_ sender: Any?) { shell.zoom = Shell.zoomLevels.first { $0 > shell.zoom + 0.01 } ?? shell.zoom }
  @objc func zoomOut(_ sender: Any?) { shell.zoom = Shell.zoomLevels.last { $0 < shell.zoom - 0.01 } ?? shell.zoom }
  @objc func actualSize(_ sender: Any?) { shell.zoom = 1 }

  /// The page listens for the shortcut itself, so the menu item sends the same key press.
  @objc func openSearchPalette(_ sender: Any?) {
    window?.makeFirstResponder(webView)
    webView.evaluateJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true }))")
  }

  func validateMenuItem(_ item: NSMenuItem) -> Bool {
    switch item.action {
    case #selector(goBack): webView.canGoBack
    case #selector(goForward): webView.canGoForward
    case #selector(zoomIn): shell.zoom < Shell.zoomLevels.last!
    case #selector(zoomOut): shell.zoom > Shell.zoomLevels.first!
    case #selector(actualSize): shell.zoom != 1
    default: true
    }
  }

  // MARK: Toolbar

  private static let historyItem = NSToolbarItem.Identifier("history")
  func toolbarDefaultItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] { [Self.historyItem] }
  func toolbarAllowedItemIdentifiers(_ toolbar: NSToolbar) -> [NSToolbarItem.Identifier] { [Self.historyItem] }

  func toolbar(_ toolbar: NSToolbar, itemForItemIdentifier identifier: NSToolbarItem.Identifier, willBeInsertedIntoToolbar flag: Bool) -> NSToolbarItem? {
    guard identifier == Self.historyItem else { return nil }
    historyButtons.target = self
    historyButtons.action = #selector(moveInHistory)
    for (segment, label) in ["Back", "Forward"].enumerated() {
      historyButtons.setToolTip(label, forSegment: segment)
      historyButtons.image(forSegment: segment)?.accessibilityDescription = label
    }
    let item = NSToolbarItem(itemIdentifier: identifier)
    item.view = historyButtons
    item.label = "Back and Forward"
    item.isNavigational = true
    return item
  }

  @objc private func moveInHistory(_ sender: NSSegmentedControl) {
    if sender.selectedSegment == 0 { webView.goBack() } else { webView.goForward() }
  }

  // MARK: Closing

  func windowWillClose(_ notification: Notification) {
    observations = []
    // Runs after every message the page has already sent, so no change is lost.
    webView.evaluateJavaScript("0") { [self] _, _ in
      webView.configuration.userContentController.removeAllScriptMessageHandlers()
      shell.saves.flush()
      shell.closed(self)
    }
  }
}
