import AppKit
import Network
import WebKit

/// Runs the workspace's server code (macos/phd/engine.mjs) in a page without a window, so a refresh
/// keeps going while the window is closed or reloaded. That page can reach neither the web nor the disk.
/// Each thing it needs from outside is one of the messages below.
@MainActor
final class Engine: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
  /// What the engine is doing, while quitting would cut it short.
  private(set) var job: String?
  private let folder: URL
  private let webView: WKWebView
  private let internet: URLSession
  private let connection = NWPathMonitor()
  private var downloads: [Int: Task<WebPage, Error>] = [:]
  private var activity: NSObjectProtocol?
  private var isLoaded = false
  private var waiting: [CheckedContinuation<Void, Never>] = []

  init(shell: Shell) throws {
    folder = shell.saves.folder

    let session = URLSessionConfiguration.ephemeral
    session.httpCookieStorage = nil
    session.urlCredentialStorage = nil
    session.urlCache = nil
    session.timeoutIntervalForResource = 60
    internet = URLSession(configuration: session)

    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .nonPersistent()
    configuration.preferences.inactiveSchedulingPolicy = .none
    if let block = shell.networkBlock { configuration.userContentController.add(block) }
    let code = try String(contentsOf: Bundle.main.url(forResource: "engine", withExtension: "js")!, encoding: .utf8)
    configuration.userContentController.addUserScript(WKUserScript(source: code, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    webView = WKWebView(frame: .zero, configuration: configuration)

    super.init()
    configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "mac")
    webView.navigationDelegate = self
    #if SELFTEST
    SelfTest.engine = webView
    #endif
    connection.start(queue: .main)
    load()
  }

  /// The address is only a name: hashing needs a secure origin, and nothing is ever requested from it.
  private func load() {
    isLoaded = false
    webView.loadHTMLString("<!doctype html><title>Engine</title>", baseURL: URL(string: "https://workspace.invalid/"))
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    isLoaded = true
    for continuation in waiting { continuation.resume() }
    waiting = []
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    setJob(nil)
    load()
  }

  /// Answers a request that the workspace's page made to /api/.
  func answer(_ request: URLRequest) async -> Reply {
    if !isLoaded { await withCheckedContinuation { waiting.append($0) } }
    let result = try? await webView.callAsyncJavaScript(
      "return await handle(method, path, body)",
      arguments: ["method": request.httpMethod ?? "GET", "path": request.url?.path() ?? "", "body": String(decoding: request.bodyData, as: UTF8.self)],
      contentWorld: .page) as? [String: Any]
    guard let status = result?["status"] as? Int, let body = result?["body"] as? String else {
      return Reply(status: 500, body: Data(#"{"error":"The workspace's engine stopped. Try again."}"#.utf8))
    }
    return Reply(status: status, body: Data(body.utf8))
  }

  // MARK: What the engine may ask for

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
    guard let ask = message.body as? [String: Any], let kind = ask["kind"] as? String else { return (nil, "Unknown message") }
    do {
      switch kind {
      case "read":
        return (try read(ask["path"] as? String ?? ""), nil)
      case "write":
        try write(ask["text"] as? String ?? "", to: ask["path"] as? String ?? "")
      case "fetch":
        let page = try await fetch(ask)
        return (["status": page.status, "headers": page.headers, "text": page.text] as [String: Any], nil)
      case "cancel":
        downloads[ask["id"] as? Int ?? 0]?.cancel()
      case "sleep":
        try await Task.sleep(for: .milliseconds(ask["ms"] as? Int ?? 0))
      case "online":
        return (isOnline, nil)
      case "job":
        setJob(ask["text"] as? String)
      case "canWrite":
        return (WritingModel.isAvailable, nil)
      case "compose":
        return (try await WritingModel.answer(ask["prompt"] as? String ?? "", instructions: ask["instructions"] as? String ?? ""), nil)
      default:
        return (nil, "Unknown message \(kind)")
      }
      return (nil, nil)
    } catch {
      return (nil, error.localizedDescription)
    }
  }

  private var isOnline: Bool {
    #if SELFTEST
    if SelfTest.isOffline { return false }
    #endif
    return connection.currentPath.status == .satisfied
  }

  /// Keeps the Mac from slowing the app down while a job runs without a window.
  private func setJob(_ text: String?) {
    job = text
    if let activity { ProcessInfo.processInfo.endActivity(activity) }
    activity = text.map { ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: $0) }
  }

  // MARK: Files

  /// The app's data folder has the same layout as phd-workspace/, limited to what the server code owns.
  private func file(_ path: String) throws -> URL {
    guard path.wholeMatch(of: /(data(\/live)?|private)\/[a-z-]+\.(json|md)/.ignoresCase()) != nil else { throw CocoaError(.fileReadInvalidFileName) }
    return folder.appending(path: path)
  }

  /// Files that were never saved here come from the app itself: the catalog and the research data it shipped with.
  /// A new build of the app may bring research data that is newer than the last refresh here. Then that is used.
  private func read(_ path: String) throws -> String {
    let url = try file(path)
    let saved = try? String(contentsOf: url, encoding: .utf8)
    let shipped = try? String(contentsOf: Bundle.main.resourceURL!.appending(path: path), encoding: .utf8)
    func date(_ text: String) -> Substring { text.prefix(200).firstMatch(of: /"generatedAt": ?"([^"]*)"/)?.1 ?? "" }
    if let saved, let shipped { return date(shipped) > date(saved) ? shipped : saved }
    guard let text = saved ?? shipped else { throw CocoaError(.fileNoSuchFile) }
    return text
  }

  private func write(_ text: String, to path: String) throws {
    let url = try file(path)
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    try Data(text.utf8).write(to: url, options: .atomic)
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
  }

  // MARK: Web pages

  private struct WebPage: Sendable {
    let status: Int
    let headers: [String: String]
    let text: String
  }

  private func fetch(_ ask: [String: Any]) async throws -> WebPage {
    guard let id = ask["id"] as? Int, let address = ask["url"] as? String, let url = URL(string: address), url.scheme == "https" else { throw URLError(.badURL) }
    var request = URLRequest(url: url)
    for (name, value) in ask["headers"] as? [String: String] ?? [:] { request.setValue(value, forHTTPHeaderField: name) }
    #if SELFTEST
    request = SelfTest.redirect(request)
    #endif
    let follow = ask["follow"] as? Bool ?? true
    let task = Task { [internet] in try await Self.download(request, follow: follow, with: internet) }
    downloads[id] = task
    defer { downloads[id] = nil }
    return try await task.value
  }

  /// Pages can be of any size, so reading stops at a limit that is above what the scraper looks at.
  @concurrent private nonisolated static func download(_ request: URLRequest, follow: Bool, with internet: URLSession) async throws -> WebPage {
    let (bytes, response) = try await internet.bytes(for: request, delegate: follow ? nil : StayOnPage())
    guard let response = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
    var body = Data()
    for try await byte in bytes {
      body.append(byte)
      if body.count == 8_000_000 { break }
    }
    bytes.task.cancel()
    var headers: [String: String] = [:]
    for name in ["Content-Type", "Location"] { headers[name] = response.value(forHTTPHeaderField: name) }
    return WebPage(status: response.statusCode, headers: headers, text: String(decoding: body, as: UTF8.self))
  }

  /// The scraper decides itself whether to follow a redirect to another site.
  private final class StayOnPage: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest) async -> URLRequest? { nil }
  }
}

private extension URLRequest {
  /// WebKit hands over a request body as data or as a stream.
  var bodyData: Data {
    if let httpBody { return httpBody }
    guard let stream = httpBodyStream else { return Data() }
    stream.open()
    defer { stream.close() }
    var data = Data()
    var buffer = [UInt8](repeating: 0, count: 65_536)
    while case let count = stream.read(&buffer, maxLength: buffer.count), count > 0 { data.append(contentsOf: buffer[..<count]) }
    return data
  }
}
