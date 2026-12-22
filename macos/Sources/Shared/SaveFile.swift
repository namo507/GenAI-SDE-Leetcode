import Foundation

/// The user's work as one readable file in Application Support.
///
/// The pages keep using localStorage, and PageScript mirrors the keys that
/// matter to this file. WebKit may clear its own storage; this file stays.
@MainActor
final class SaveFile {
  struct Contents: Codable {
    var app: String
    /// Counts changes. The page keeps the same counter, which shows which copy is newer.
    var revision: Int
    var savedAt: Date
    var values: [String: String]
  }

  enum Problem: LocalizedError {
    case notABackup(String)
    var errorDescription: String? {
      switch self {
      case .notABackup(let app): "That file is not a \(app) backup."
      }
    }
  }

  let folder: URL
  private(set) var contents: Contents
  /// Set when the file could not be read at launch, with what was used instead.
  private(set) var damage: String?
  var onFailure: ((Error) -> Void)?

  private var writeTimer: Timer?
  private var file: URL { folder.appending(path: "storage.json") }
  var backups: URL { folder.appending(path: "Backups") }

  init(app: String, folder: URL) {
    self.folder = folder
    contents = Contents(app: app, revision: 0, savedAt: .now, values: [:])
    makePrivate(folder: folder)
    guard FileManager.default.fileExists(atPath: file.path) else { return }
    if let saved = try? read(file) { contents = saved } else { recover() }
  }

  // MARK: Changes from the page

  func set(_ key: String, to value: String?, revision: Int) {
    contents.values[key] = value
    contents.revision = max(contents.revision + 1, revision)
    scheduleWrite()
  }

  /// The page has newer values than the file, for example after a crash before the last write.
  func merge(_ values: [String: String], revision: Int) {
    contents.values.merge(values) { $1 }
    contents.revision = max(contents.revision, revision)
    scheduleWrite()
  }

  private func scheduleWrite() {
    guard writeTimer == nil else { return }
    let timer = Timer(timeInterval: 0.3, repeats: false) { [weak self] _ in
      MainActor.assumeIsolated { self?.flush() }
    }
    RunLoop.main.add(timer, forMode: .common) // Also fires while a menu or sheet is open.
    writeTimer = timer
  }

  /// Writes pending changes now.
  func flush() {
    guard writeTimer != nil else { return }
    writeTimer?.invalidate()
    writeTimer = nil
    do {
      keepDailyBackup()
      contents.savedAt = .now
      try write(contents, to: file)
    } catch {
      onFailure?(error)
    }
  }

  // MARK: Backups

  func export(to url: URL) throws {
    flush()
    try write(contents, to: url)
  }

  func restore(from url: URL) throws {
    guard let backup = try? read(url) else { throw Problem.notABackup(contents.app) }
    flush()
    if !contents.values.isEmpty {
      try write(contents, to: backups.appending(path: "Before restore \(Self.stamp("yyyy-MM-dd HH.mm.ss")).json"))
    }
    contents.values = backup.values
    contents.revision += 1
    contents.savedAt = .now
    try write(contents, to: file)
  }

  /// Keeps the file as it was before each day's first change, for the last 30 days with changes.
  private func keepDailyBackup() {
    let today = backups.appending(path: "\(Self.stamp("yyyy-MM-dd")).json")
    guard FileManager.default.fileExists(atPath: file.path), !FileManager.default.fileExists(atPath: today.path) else { return }
    makePrivate(folder: backups)
    try? FileManager.default.copyItem(at: file, to: today)
    let daily = dailyBackups()
    for old in daily.dropLast(30) { try? FileManager.default.removeItem(at: old) }
  }

  private func dailyBackups() -> [URL] {
    let files = (try? FileManager.default.contentsOfDirectory(at: backups, includingPropertiesForKeys: nil)) ?? []
    return files.filter { $0.lastPathComponent.wholeMatch(of: /\d{4}-\d{2}-\d{2}\.json/) != nil }
      .sorted { $0.lastPathComponent < $1.lastPathComponent }
  }

  /// Sets an unreadable file aside and falls back to the newest readable backup.
  private func recover() {
    let aside = folder.appending(path: "storage damaged \(Self.stamp("yyyy-MM-dd HH.mm.ss")).json")
    try? FileManager.default.moveItem(at: file, to: aside)
    let backup = dailyBackups().reversed().lazy.compactMap { url in (try? self.read(url)).map { (url, $0) } }.first
    if let (url, saved) = backup {
      contents = saved
      damage = "The last backup (\(url.deletingPathExtension().lastPathComponent)) was opened instead. The damaged file is kept as “\(aside.lastPathComponent)”."
    } else {
      damage = "The damaged file is kept as “\(aside.lastPathComponent)”."
    }
  }

  // MARK: Files

  private func read(_ url: URL) throws -> Contents {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .iso8601
    let saved = try decoder.decode(Contents.self, from: Data(contentsOf: url))
    guard saved.app == contents.app else { throw Problem.notABackup(contents.app) }
    return saved
  }

  /// Replaces the file in one step, so a crash never leaves half a file. Readable only by this user.
  private func write(_ contents: Contents, to url: URL) throws {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .iso8601
    encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
    makePrivate(folder: folder)
    if url.deletingLastPathComponent().standardizedFileURL == backups.standardizedFileURL { makePrivate(folder: backups) }
    try encoder.encode(contents).write(to: url, options: .atomic)
    try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
  }

  private func makePrivate(folder: URL) {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
  }

  private static func stamp(_ format: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.dateFormat = format
    return formatter.string(from: .now)
  }
}
