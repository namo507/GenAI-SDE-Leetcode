import AppKit

/// What differs between the apps that share this shell.
struct AppProfile {
  struct Page {
    let title: String
    let path: String
  }

  let name: String
  /// Pages are served as <scheme>://app/..., which gives each app its own origin.
  let scheme: String
  /// localStorage keys that start with one of these hold the user's work and are kept in the save file.
  let savedKeys: [String]
  let pages: [Page]
  let settingsPath: String?
  /// The page opens its own search palette on Command-K.
  let hasSearchPalette: Bool
  /// Needs pages that pick up changes made in another window.
  let allowsManyWindows: Bool
  /// Fixed look for pages that have only one. Otherwise the window follows the page's theme.
  let appearance: NSAppearance.Name?
  let contentSecurityPolicy: String
  let windowSize: NSSize
  /// Where a new window starts, given the saved values.
  let startPath: ([String: String]) -> String

  func url(_ path: String) -> URL { URL(string: "\(scheme)://app\(path)")! }
}
