import AppKit

let profile = AppProfile(
  name: "PhD Workspace",
  scheme: "phdworkspace",
  savedKeys: ["phd-workspace."],
  // The same order as `nav` in phd-workspace/src/app.jsx.
  pages: [
    .init(title: "PI & Program Tracker", path: "/#tracker"),
    .init(title: "CV Builder", path: "/#cv"),
    .init(title: "Application Studio", path: "/#studio"),
    .init(title: "Evidence Library", path: "/#library"),
    .init(title: "Live Monitoring", path: "/#sources"),
  ],
  settingsPath: nil,
  hasSearchPalette: false,
  allowsManyWindows: false,
  appearance: .aqua,
  contentSecurityPolicy: """
    default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; \
    connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
    """,
  windowSize: NSSize(width: 1440, height: 900),
  startPath: { _ in "/#tracker" }
)

#if SELFTEST
let shell = SelfTest.shell(profile)
#else
let shell = Shell(profile: profile)
#endif
var engine: Engine?
shell.onLaunch = {
  do {
    let started = try Engine(shell: shell)
    engine = started
    shell.server.route = { request in request.url?.path().hasPrefix("/api/") == true ? await started.answer(request) : nil }
    shell.unfinishedWork = { started.job }
  } catch {
    shell.show(error, title: "Refreshing and monitoring are not available")
  }
}
shell.run()
