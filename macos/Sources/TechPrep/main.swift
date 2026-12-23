import AppKit

let profile = AppProfile(
  name: "TechPrep OS",
  scheme: "techprep",
  savedKeys: ["techprep-os:"],
  // The same order as components/shell/nav.ts.
  pages: [
    .init(title: "Today", path: "/dashboard"),
    .init(title: "Roadmap", path: "/roadmap"),
    .init(title: "Topics", path: "/topics"),
    .init(title: "Animated Lessons", path: "/watch"),
    .init(title: "Learning Studio", path: "/labs"),
    .init(title: "Glossary", path: "/glossary"),
    .init(title: "Practice", path: "/practice"),
    .init(title: "Mock Interviews", path: "/interviews"),
    .init(title: "Projects", path: "/projects"),
    .init(title: "Analytics", path: "/analytics"),
  ],
  settingsPath: "/settings",
  hasSearchPalette: true,
  allowsManyWindows: true,
  appearance: nil,
  // Pyodide and webR compile WebAssembly and evaluate generated JavaScript. Everything still has to come from the app itself.
  contentSecurityPolicy: """
    default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; \
    object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
    """,
  windowSize: NSSize(width: 1360, height: 880),
  startPath: { saved in
    struct Progress: Decodable { struct Settings: Decodable { let onboarded: Bool }; let settings: Settings }
    let progress = saved["techprep-os:progress:v1"].flatMap { try? JSONDecoder().decode(Progress.self, from: Data($0.utf8)) }
    return progress?.settings.onboarded == true ? "/dashboard" : "/"
  }
)

#if SELFTEST
SelfTest.shell(profile).run()
#else
Shell(profile: profile).run()
#endif
