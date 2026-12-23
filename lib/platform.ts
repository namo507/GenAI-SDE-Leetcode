/**
 * Where this build runs. macos/build.mjs builds the Mac app with
 * NEXT_PUBLIC_DESKTOP=1. That app ships the Python and R runtimes and keeps
 * progress in a file on disk, so it never downloads a runtime and wording about
 * browsers and connections does not apply. The website build leaves this unset.
 */
export const DESKTOP = process.env.NEXT_PUBLIC_DESKTOP === "1";

/** Same-origin folders with the bundled runtimes. The website loads the same files from their CDNs. */
export const LOCAL_RUNTIME = DESKTOP ? { pyodide: "/runtime/pyodide/", webr: "/runtime/webr/", rPackages: "/runtime/r-repo/" } : null;

/** Finishes sentences such as "Progress stays ..." and "Programs run ...". */
export const STORED_HERE = DESKTOP ? "on this Mac" : "in this browser";
export const RUNS_HERE = DESKTOP ? "on this Mac" : "in your browser";
/** What to try when a runtime does not start. */
export const RUNTIME_HELP = DESKTOP ? "Run again, or quit and reopen the app." : "Check your connection and try again.";
