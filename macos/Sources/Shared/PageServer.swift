import Foundation
import WebKit

struct Reply {
  var status = 200
  var type = "application/json; charset=utf-8"
  var body = Data()
}

/// Answers the web view's requests from files inside the app, so there is no
/// web server, no open port and nothing to reach from outside.
@MainActor
final class PageServer: NSObject, WKURLSchemeHandler {
  /// Answers requests that are not for files. Returns nil to look for a file instead.
  var route: (@MainActor (URLRequest) async -> Reply?)?
  private let root: URL
  private let policy: String
  private var answers: [ObjectIdentifier: Task<Void, Never>] = [:]

  init(root: URL, policy: String) {
    self.root = root.standardizedFileURL
    self.policy = policy
  }

  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    answers[ObjectIdentifier(task)] = Task {
      let reply: Reply
      if let answer = await route?(task.request) {
        reply = answer
      } else {
        reply = await Self.file(at: task.request.url?.path(percentEncoded: false) ?? "/", in: root)
      }
      finish(task, with: reply)
    }
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
    answers.removeValue(forKey: ObjectIdentifier(task))?.cancel()
  }

  private func finish(_ task: WKURLSchemeTask, with reply: Reply) {
    // WebKit throws if a request is answered after it was stopped.
    guard answers.removeValue(forKey: ObjectIdentifier(task)) != nil, let url = task.request.url else { return }
    let headers = [
      "Content-Type": reply.type,
      "Content-Length": String(reply.body.count),
      "Content-Security-Policy": policy,
      "X-Content-Type-Options": "nosniff",
    ]
    task.didReceive(HTTPURLResponse(url: url, statusCode: reply.status, httpVersion: "HTTP/1.1", headerFields: headers)!)
    task.didReceive(reply.body)
    task.didFinish()
  }

  /// /dashboard is served by dashboard.html, as on a static web host.
  @concurrent private nonisolated static func file(at path: String, in root: URL) async -> Reply {
    let trimmed = path.split(separator: "/").joined(separator: "/")
    for name in trimmed.isEmpty ? ["index.html"] : [trimmed, "\(trimmed)/index.html", "\(trimmed).html"] {
      let url = root.appending(path: name).standardizedFileURL
      guard url.path.hasPrefix(root.path + "/"), let reply = read(url) else { continue }
      return reply
    }
    var missing = read(root.appending(path: "404.html")) ?? Reply(type: "text/plain; charset=utf-8", body: Data("Not found".utf8))
    missing.status = 404
    return missing
  }

  private nonisolated static func read(_ url: URL) -> Reply? {
    var isFolder: ObjCBool = false
    guard FileManager.default.fileExists(atPath: url.path, isDirectory: &isFolder), !isFolder.boolValue,
          let body = try? Data(contentsOf: url, options: .mappedIfSafe) else { return nil }
    return Reply(type: types[url.pathExtension.lowercased()] ?? "application/octet-stream", body: body)
  }

  private nonisolated static let types = [
    "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8",
    "mjs": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8", "txt": "text/plain; charset=utf-8",
    "wasm": "application/wasm", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "ico": "image/x-icon",
    "woff": "font/woff", "woff2": "font/woff2", "webmanifest": "application/manifest+json",
  ]
}
