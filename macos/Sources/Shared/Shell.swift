import AppKit
import UniformTypeIdentifiers
import WebKit

/// The app: its windows, menus and saved work.
@MainActor
final class Shell: NSObject, NSApplicationDelegate {
  static let zoomLevels: [Double] = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3]

  let profile: AppProfile
  let saves: SaveFile
  let server: PageServer
  let dataStore: WKWebsiteDataStore
  /// Small things about the app itself: zoom, the last folder, the window's colors.
  let settings: UserDefaults
  private(set) var networkBlock: WKContentRuleList?
  private(set) var windows: [BrowserWindow] = []
  /// Runs once the app is ready, before the first window opens.
  var onLaunch: (() -> Void)?
  /// A reason to ask before quitting, such as work still running.
  var unfinishedWork: (() -> String?)?
  private var reportedSaveFailure = false

  init(profile: AppProfile, dataFolder: URL? = nil, dataStore: WKWebsiteDataStore = .default(), settings: UserDefaults = .standard) {
    self.profile = profile
    self.dataStore = dataStore
    self.settings = settings
    saves = SaveFile(app: profile.name, folder: dataFolder ?? URL.applicationSupportDirectory.appending(path: profile.name))
    server = PageServer(root: Bundle.main.resourceURL!.appending(path: "web"), policy: profile.contentSecurityPolicy)
  }

  /// Runs the app until the user quits.
  func run() -> Never {
    let app = NSApplication.shared
    app.delegate = self
    app.setActivationPolicy(.regular)
    withExtendedLifetime(self) { app.run() }
    exit(0)
  }

  var zoom: Double {
    get { settings.object(forKey: "zoom") as? Double ?? 1 }
    set {
      settings.set(newValue, forKey: "zoom")
      for window in windows { window.webView.pageZoom = newValue }
    }
  }

  // MARK: Life cycle

  func applicationWillFinishLaunching(_ notification: Notification) { NSApp.mainMenu = mainMenu() }

  func applicationDidFinishLaunching(_ notification: Notification) {
    saves.onFailure = { [weak self] error in
      guard let self, !reportedSaveFailure else { return }
      reportedSaveFailure = true
      show(error, title: "Your latest changes could not be saved to disk")
    }
    Task {
      networkBlock = try? await Self.blockNetwork()
      onLaunch?()
      openWindow()
      NSApp.activate()
      if let damage = saves.damage { show(damage, title: "The saved data could not be read") }
    }
  }

  /// The pages are local, so WebKit is told to refuse every web address as well.
  private static func blockNetwork() async throws -> WKContentRuleList? {
    let rules = ["^https?://", "^wss?://"].map { ["trigger": ["url-filter": $0], "action": ["type": "block"]] }
    let json = String(decoding: try JSONSerialization.data(withJSONObject: rules), as: UTF8.self)
    return try await WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "no-network", encodedContentRuleList: json)
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows: Bool) -> Bool {
    if windows.isEmpty { openWindow() }
    return true
  }

  func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    if let reason = unfinishedWork?(), !confirmQuit(reason) { return .terminateCancel }
    var waiting = windows.count
    var finished = false
    let finish = { [self] in
      guard !finished else { return }
      finished = true
      saves.flush()
      NSApp.reply(toApplicationShouldTerminate: true)
    }
    // Each answer arrives after everything that page has already sent to be saved.
    for window in windows {
      window.webView.evaluateJavaScript("0") { _, _ in
        waiting -= 1
        if waiting == 0 { finish() }
      }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + (windows.isEmpty ? 0 : 1)) { finish() }
    return .terminateLater
  }

  // MARK: Windows

  private var frontWindow: BrowserWindow? {
    NSApp.keyWindow?.windowController as? BrowserWindow ?? NSApp.mainWindow?.windowController as? BrowserWindow ?? windows.last
  }

  @discardableResult
  func openWindow(at path: String? = nil) -> BrowserWindow {
    let window = BrowserWindow(shell: self, path: path ?? profile.startPath(saves.contents.values))
    if let front = frontWindow?.window, let frame = window.window?.frame {
      window.window?.setFrame(NSRect(origin: NSPoint(x: front.frame.minX + 24, y: front.frame.minY - 24), size: front.frame.size), display: false)
      if window.window?.screen == nil { window.window?.setFrame(frame, display: false) }
    }
    windows.append(window)
    window.showWindow(nil)
    window.window?.makeFirstResponder(window.webView)
    return window
  }

  /// A link the user asked to open separately.
  func openWindow(at url: URL) {
    let path = url.path(percentEncoded: true) + (url.query(percentEncoded: true).map { "?\($0)" } ?? "") + (url.fragment(percentEncoded: true).map { "#\($0)" } ?? "")
    if profile.allowsManyWindows { openWindow(at: path) } else { frontWindow?.go(to: path) }
  }

  func closed(_ window: BrowserWindow) { windows.removeAll { $0 === window } }

  func show(_ error: Error, title: String, in window: NSWindow? = nil) { show(error.localizedDescription, title: title, in: window) }

  func show(_ text: String, title: String, in window: NSWindow? = nil) {
    #if SELFTEST
    return SelfTest.alerted("\(title): \(text)")
    #else
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = text
    if let window = window ?? frontWindow?.window { alert.beginSheetModal(for: window) } else { alert.runModal() }
    #endif
  }

  private func confirmQuit(_ reason: String) -> Bool {
    #if SELFTEST
    return SelfTest.confirmed(reason)
    #else
    let alert = NSAlert()
    alert.messageText = "Quit \(profile.name)?"
    alert.informativeText = reason
    alert.addButton(withTitle: "Quit")
    alert.addButton(withTitle: "Cancel")
    return alert.runModal() == .alertFirstButtonReturn
    #endif
  }

  func openInBrowser(_ url: URL) {
    #if SELFTEST
    SelfTest.opened(url)
    #else
    NSWorkspace.shared.open(url)
    #endif
  }

  // MARK: Commands

  @objc private func newWindow(_ sender: Any?) { openWindow() }

  @objc private func openPage(_ item: NSMenuItem) {
    guard let path = item.representedObject as? String else { return }
    guard let window = frontWindow else { return _ = openWindow(at: path) }
    window.window?.makeKeyAndOrderFront(nil)
    window.go(to: path)
  }

  @objc private func showData(_ sender: Any?) { NSWorkspace.shared.activateFileViewerSelecting([saves.folder]) }

  @objc private func backUp(_ sender: Any?) {
    let panel = NSSavePanel()
    panel.nameFieldStringValue = "\(profile.name) backup \(Date.now.formatted(.iso8601.year().month().day())).json"
    panel.allowedContentTypes = [.json]
    Task {
      guard let url = await ask(panel) else { return }
      do { try saves.export(to: url) } catch { show(error, title: "The backup could not be saved") }
    }
  }

  @objc private func restore(_ sender: Any?) {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.json]
    panel.message = "Choose a \(profile.name) backup. It replaces your current data, which is kept in the Backups folder."
    panel.prompt = "Restore"
    Task {
      guard let url = await ask(panel, from: FileManager.default.fileExists(atPath: saves.backups.path) ? saves.backups : nil) else { return }
      do {
        try saves.restore(from: url)
        for window in windows { window.reloadSavedWork() }
      } catch {
        show(error, title: "Nothing was restored")
      }
    }
  }

  /// Shows an open or save panel and returns the chosen file. Without a `folder` it starts in the one used last, and at
  /// first in Downloads. macOS would suggest Documents, which often syncs to iCloud.
  func ask(_ panel: NSSavePanel, in window: NSWindow? = nil, from folder: URL? = nil) async -> URL? {
    #if SELFTEST
    return SelfTest.answer(to: panel)
    #else
    let lastFolder = "LastFolder"
    panel.directoryURL = folder ?? settings.url(forKey: lastFolder) ?? .downloadsDirectory
    let window = window ?? frontWindow?.window
    let response = if let window { await panel.beginSheetModal(for: window) } else { panel.runModal() }
    guard response == .OK, let url = panel.url else { return nil }
    if folder == nil { settings.set(url.deletingLastPathComponent(), forKey: lastFolder) }
    return url
    #endif
  }

  // MARK: Menus

  private func item(_ title: String, _ action: Selector?, _ key: String = "", _ modifiers: NSEvent.ModifierFlags = .command, target: AnyObject? = nil) -> NSMenuItem {
    let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
    item.keyEquivalentModifierMask = modifiers
    item.target = target
    return item
  }

  private func pageItem(_ page: AppProfile.Page, _ key: String) -> NSMenuItem {
    let item = item(page.title, #selector(openPage), key, target: self)
    item.representedObject = page.path
    return item
  }

  private func menu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
    let holder = NSMenuItem(title: title, action: nil, keyEquivalent: "")
    holder.submenu = NSMenu(title: title)
    holder.submenu?.items = items
    return holder
  }

  private func mainMenu() -> NSMenu {
    let services = menu("Services", [])
    NSApp.servicesMenu = services.submenu
    var appItems = [item("About \(profile.name)", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator()]
    if let path = profile.settingsPath { appItems += [pageItem(.init(title: "Settings…", path: path), ","), .separator()] }
    appItems += [
      services, .separator(),
      item("Hide \(profile.name)", #selector(NSApplication.hide), "h"),
      item("Hide Others", #selector(NSApplication.hideOtherApplications), "h", [.command, .option]),
      item("Show All", #selector(NSApplication.unhideAllApplications)), .separator(),
      item("Quit \(profile.name)", #selector(NSApplication.terminate), "q"),
    ]

    let file = [
      item(profile.allowsManyWindows ? "New Window" : "Open Window", profile.allowsManyWindows ? #selector(newWindow) : #selector(showWindow), "n", target: self),
      item("Close", #selector(NSWindow.performClose), "w"), .separator(),
      item("Back Up Data…", #selector(backUp), target: self),
      item("Restore from Backup…", #selector(restore), target: self),
      item("Show Data in Finder", #selector(showData), target: self), .separator(),
      item("Print…", #selector(BrowserWindow.printPage), "p"),
    ]

    let edit = [
      item("Undo", Selector(("undo:")), "z"),
      item("Redo", Selector(("redo:")), "z", [.command, .shift]), .separator(),
      item("Cut", #selector(NSText.cut), "x"),
      item("Copy", #selector(NSText.copy), "c"),
      item("Paste", #selector(NSText.paste), "v"),
      item("Paste and Match Style", #selector(NSTextView.pasteAsPlainText), "v", [.command, .option, .shift]),
      item("Delete", #selector(NSText.delete)),
      item("Select All", #selector(NSText.selectAll), "a"), .separator(),
      menu("Find", [
        item("Find…", #selector(BrowserWindow.openFindBar), "f"),
        item("Find Next", #selector(BrowserWindow.findNext), "g"),
        item("Find Previous", #selector(BrowserWindow.findPrevious), "g", [.command, .shift]),
      ]),
      menu("Spelling and Grammar", [
        item("Show Spelling and Grammar", #selector(NSText.showGuessPanel), ":"),
        item("Check Document Now", #selector(NSText.checkSpelling), ";"), .separator(),
        item("Check Spelling While Typing", #selector(NSTextView.toggleContinuousSpellChecking)),
        item("Check Grammar With Spelling", #selector(NSTextView.toggleGrammarChecking)),
        item("Correct Spelling Automatically", #selector(NSTextView.toggleAutomaticSpellingCorrection)),
      ]),
      menu("Speech", [
        item("Start Speaking", #selector(NSTextView.startSpeaking)),
        item("Stop Speaking", #selector(NSTextView.stopSpeaking)),
      ]),
    ]

    // Command-= does the same as Command-+ without Shift.
    let zoomIn = item("Zoom In", #selector(BrowserWindow.zoomIn), "=")
    zoomIn.isHidden = true
    zoomIn.allowsKeyEquivalentWhenHidden = true
    var view = [
      item("Reload Page", #selector(BrowserWindow.reloadPage), "r"), .separator(),
      item("Actual Size", #selector(BrowserWindow.actualSize), "0"),
      item("Zoom In", #selector(BrowserWindow.zoomIn), "+"), zoomIn,
      item("Zoom Out", #selector(BrowserWindow.zoomOut), "-"), .separator(),
      item("Enter Full Screen", #selector(NSWindow.toggleFullScreen), "f", [.command, .control]),
    ]
    if profile.hasSearchPalette { view.insert(contentsOf: [item("Search…", #selector(BrowserWindow.openSearchPalette), "k"), .separator()], at: 0) }

    var go = [
      item("Back", #selector(BrowserWindow.goBack), "["),
      item("Forward", #selector(BrowserWindow.goForward), "]"), .separator(),
    ]
    for (index, page) in profile.pages.enumerated() { go.append(pageItem(page, index < 9 ? String(index + 1) : "")) }

    let window = menu("Window", [
      item("Minimize", #selector(NSWindow.performMiniaturize), "m"),
      item("Zoom", #selector(NSWindow.performZoom)), .separator(),
      item("Bring All to Front", #selector(NSApplication.arrangeInFront)),
    ])
    NSApp.windowsMenu = window.submenu

    let bar = NSMenu()
    bar.items = [menu(profile.name, appItems), menu("File", file), menu("Edit", edit), menu("View", view), menu("Go", go), window]
    return bar
  }

  @objc private func showWindow(_ sender: Any?) {
    if let window = windows.first?.window { window.makeKeyAndOrderFront(nil) } else { openWindow() }
  }
}
