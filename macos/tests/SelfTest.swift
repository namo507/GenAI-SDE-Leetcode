import AppKit
import WebKit

/// Lets macos/test.mjs drive the packaged app: one JSON command per line on
/// standard input, one JSON answer per line on standard output. Compiled only
/// into the test copies, which keep their data in a folder of their own.
@MainActor
enum SelfTest {
  private static var shell: Shell!
  /// Files the next open and save panels answer with.
  private static var chosenFiles: [URL] = []
  private(set) static var openedLinks: [URL] = []
  private static var alerts: [String] = []

  static func shell(_ profile: AppProfile) -> Shell {
    let environment = ProcessInfo.processInfo.environment
    let folder = URL(filePath: environment["SELFTEST_DATA"]!)
    shell = Shell(
      profile: profile, dataFolder: folder, dataStore: WKWebsiteDataStore(forIdentifier: UUID(uuidString: environment["SELFTEST_STORE"]!)!),
      settings: UserDefaults(suiteName: folder.appending(path: "settings").path)!)
    Thread.detachNewThread {
      while let line = readLine() {
        let data = Data(line.utf8)
        DispatchQueue.main.async { Task { await handle(data) } }
      }
      DispatchQueue.main.async { exit(3) } // The driver is gone.
    }
    return shell
  }

  /// Notes everything that goes wrong on a page from its first moment, and keeps narration silent.
  static let recorder = WKUserScript(source: """
    window.__problems = [];
    window.__spoken = [];
    // Browsers report "ResizeObserver loop" when a size change waits for the next frame. Nothing is wrong then.
    addEventListener("error", (e) => e.message?.startsWith("ResizeObserver loop") || __problems.push(e.message ? `error: ${e.message} (${e.filename}:${e.lineno})` : `failed to load ${e.target?.src ?? e.target?.href}`), true);
    addEventListener("unhandledrejection", (e) => __problems.push(`rejection: ${e.reason?.message ?? e.reason}`));
    addEventListener("securitypolicyviolation", (e) => __problems.push(`policy: ${e.violatedDirective} ${e.blockedURI}`));
    for (const level of ["error", "warn"]) {
      const log = console[level];
      console[level] = (...args) => { __problems.push(`console.${level}: ${args.join(" ").slice(0, 300)}`); log.apply(console, args); };
    }
    const speak = SpeechSynthesis.prototype.speak;
    SpeechSynthesis.prototype.speak = function (utterance) {
      utterance.volume = 0;
      const entry = { voice: utterance.voice?.name, uri: utterance.voice?.voiceURI, text: utterance.text, rate: utterance.rate, words: 0, ended: false };
      utterance.addEventListener("boundary", () => { entry.words++; });
      utterance.addEventListener("end", () => { entry.ended = true; });
      __spoken.push(entry);
      speak.call(this, utterance);
    };
    """, injectionTime: .atDocumentStart, forMainFrameOnly: true)

  /// WebKit pauses animations in covered windows. Tests run behind other windows, so there this is turned off.
  static func prepare(_ webView: WKWebView) {
    webView.setValue(false, forKey: "windowOcclusionDetectionEnabled")
    firstColor = webView.window?.backgroundColor.usingColorSpace(.sRGB).map { [$0.redComponent, $0.greenComponent, $0.blueComponent].map { Int(($0 * 255).rounded()) } } ?? []
  }

  /// The color of the newest window before its page has painted.
  private static var firstColor: [Int] = []

  static func answer(to panel: NSSavePanel) -> URL? {
    guard !chosenFiles.isEmpty else { return nil }
    let url = chosenFiles.removeFirst()
    // A folder means "save it here under the suggested name".
    return url.hasDirectoryPath && !(panel is NSOpenPanel) ? url.appending(path: panel.nameFieldStringValue) : url
  }

  /// The engine's page has no window. Tests reach it as window -1.
  static var engine: WKWebView?

  /// Sends the engine's requests to the driver's stand-in for the web, as http://127.0.0.1:port/<host>/<path>.
  static func redirect(_ request: URLRequest) -> URLRequest {
    guard let server = ProcessInfo.processInfo.environment["SELFTEST_WEB"], let url = request.url else { return request }
    var changed = request
    changed.url = URL(string: "\(server)/\(url.absoluteString.dropFirst("https://".count))")
    return changed
  }

  static func opened(_ url: URL) { openedLinks.append(url) }
  static func alerted(_ text: String) { alerts.append(text) }

  /// What questions are answered with. Each question is noted as an alert.
  private static var agrees = true
  static func confirmed(_ question: String) -> Bool {
    alerts.append(question)
    return agrees
  }

  static var isOffline: Bool { ProcessInfo.processInfo.environment["SELFTEST_OFFLINE"] != nil }

  private static func handle(_ data: Data) async {
    guard let command = try? JSONSerialization.jsonObject(with: data) as? [String: Any], let id = command["id"] as? Int else { return }
    var answer: [String: Any] = ["id": id]
    do { answer["value"] = try await perform(command) ?? NSNull() } catch { answer["error"] = describe(error) }
    let line = (try? JSONSerialization.data(withJSONObject: answer)) ?? Data("{\"id\":\(id),\"error\":\"The answer was not JSON\"}".utf8)
    FileHandle.standardOutput.write(line + Data("\n".utf8))
  }

  private static func describe(_ error: Error) -> String {
    let info = (error as NSError).userInfo
    return info["WKJavaScriptExceptionMessage"] as? String ?? "\(error.localizedDescription) \(info)"
  }

  private struct Failure: LocalizedError { let errorDescription: String? }

  private static func perform(_ command: [String: Any]) async throws -> Any? {
    let index = command["window"] as? Int ?? 0
    let text = command["text"] as? String ?? ""
    if command["op"] as? String == "state" {
      return [
        "windows": shell.windows.map { ["title": $0.window?.title ?? "", "url": $0.webView.url?.absoluteString ?? "", "dark": $0.window?.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua, "zoom": $0.webView.pageZoom, "canGoBack": $0.webView.canGoBack, "toolbar": $0.window?.toolbar?.visibleItems?.count ?? 0] },
        "firstColor": firstColor, "links": openedLinks.map(\.absoluteString), "alerts": alerts, "processes": shell.windows.compactMap { $0.webView.value(forKey: "_webProcessIdentifier") as? Int },
      ]
    }
    if command["op"] as? String == "menu" {
      guard let item = find(text, in: NSApp.mainMenu!) else { throw Failure(errorDescription: "No menu item \(text)") }
      // Tests run in the background, where no window is key, so the front window's actions are looked up here.
      let candidates: [NSObject?] = [item.target as? NSObject, shell.windows.last, shell.windows.last?.window, NSApp]
      guard let target = candidates.compactMap({ $0 }).first(where: { $0.responds(to: item.action!) }) else { return "no target" }
      if let window = target as? BrowserWindow, !window.validateMenuItem(item) { return "disabled" }
      return NSApp.sendAction(item.action!, to: target, from: item)
    }
    if command["op"] as? String == "choose" {
      chosenFiles = (command["files"] as? [String] ?? []).map { URL(filePath: $0) }
      return nil
    }
    if index == -1, let engine, command["op"] as? String == "crash" {
      crash(engine)
      return nil
    }
    if index == -1, let engine { return try await engine.callAsyncJavaScript(text, arguments: command["with"] as? [String: Any] ?? [:], in: nil, contentWorld: .page) }
    if command["op"] as? String == "agree" {
      agrees = command["yes"] as? Bool ?? true
      return nil
    }
    guard shell.windows.indices.contains(index) else { throw Failure(errorDescription: "No window \(index)") }
    let window = shell.windows[index], view = window.webView
    switch command["op"] as? String {
    case "go":
      window.go(to: text)
      return nil
    case "js":
      return try await view.callAsyncJavaScript(text, arguments: command["with"] as? [String: Any] ?? [:], in: nil, contentWorld: .page)
    case "resize":
      window.window?.setContentSize(NSSize(width: command["width"] as! Int, height: command["height"] as! Int))
      return nil
    case "snap":
      let image = try await view.takeSnapshot(configuration: nil)
      try NSBitmapImageRep(data: image.tiffRepresentation!)!.representation(using: .png, properties: [:])!.write(to: URL(filePath: text))
      return nil
    case "pdf":
      let operation = window.printOperation()
      operation.showsPrintPanel = false
      operation.showsProgressPanel = false
      operation.printInfo.jobDisposition = .save
      operation.printInfo.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = URL(filePath: text)
      operation.runModal(for: window.window!, delegate: nil, didRun: nil, contextInfo: nil)
      return nil
    case "cover":
      // As when another app's window is in front: the page counts as hidden, and WebKit stops painting it.
      if command["yes"] as? Bool == true { window.window?.orderOut(nil) } else { window.window?.orderBack(nil) }
      return nil
    case "find":
      // Typing in the find bar.
      window.findBar.field.stringValue = text
      window.findBar.controlTextDidChange(Notification(name: NSControl.textDidChangeNotification, object: window.findBar.field))
      return nil
    case "found":
      return ["bar": !window.findBar.isHidden, "status": window.findBar.status.stringValue] as [String: Any]
    case "close":
      window.window?.performClose(nil)
      return nil
    case "crash":
      crash(view)
      return nil
    default:
      throw Failure(errorDescription: "Unknown command")
    }
  }

  private static func crash(_ view: WKWebView) {
    kill(pid_t(view.value(forKey: "_webProcessIdentifier") as! Int), SIGKILL)
  }

  private static func find(_ title: String, in menu: NSMenu) -> NSMenuItem? {
    for item in menu.items {
      if item.title == title, item.submenu == nil { return item }
      if let found = item.submenu.flatMap({ find(title, in: $0) }) { return found }
    }
    return nil
  }
}
