# Mac apps

TechPrep OS and PhD Workspace as two native Mac apps. They are built from the same sources as the websites, run without a
server, an account or a key, and keep everything you do on this Mac.

## Build and install

You need Node, as for the websites, and Apple's Command Line Tools (`xcode-select --install`). Xcode is not needed.
The apps run on macOS 26 or later.

```bash
npm install
node macos/build.mjs --install
```

This puts **TechPrep OS** and **PhD Workspace** in `/Applications`. Quit the apps before you install a new build. Your
work is kept, because it is not inside the apps. To build one app, name it: `node macos/build.mjs phd --install`.

The first build downloads 70 MB of runtime files (Python, R and two fonts) from jsdelivr.net, r-wasm.org and gstatic.com
into `macos/.cache`. Each file must match the checksum in `runtimes.lock.json`. Later builds work offline.

The apps are signed for the Mac that built them. On another Mac, build them there.

## Where your work is

| App | Folder |
| --- | --- |
| TechPrep OS | `~/Library/Application Support/TechPrep OS` |
| PhD Workspace | `~/Library/Application Support/PhD Workspace` |

- `storage.json` holds your progress, drafts and settings. It is written a moment after each change.
- `Backups` holds the file from before each day's first change, for the last 30 days with changes.
- PhD Workspace also keeps `data/live` (results of a refresh) and `private` (lab evidence and other files that must never
  be in the repository, with the same names as in `phd-workspace/private`).

**File > Back Up Data** and **File > Restore from Backup** move your work to another Mac. **File > Show Data in Finder**
opens the folder. Only your user account can read it.

## What uses the internet

TechPrep OS never does. Python and R run inside the app, and links to other sites open in your browser.

PhD Workspace does only when you ask it to:

- **Refresh openings** and **Re-read pages** read public university pages and OpenAlex, exactly as the website does. A few
  dozen university sites refuse the website's reader and accept the app, so a refresh here covers more pages.
- **Check sources now** reads the official pages in the catalog. The hourly check is off until you switch it on.

Requests carry no cookies and nothing about you, follow each site's robots.txt, and read one page of a university at a time.
Everything else works offline. **AI-assisted draft** uses the language model that is part of macOS, so the text stays on
the Mac. It needs Apple Intelligence to be switched on, and the button is hidden otherwise.

## How it works

```
Sources/Shared     window, menus, file saving, printing, and the server for the app's own pages
Sources/TechPrep   what is specific to TechPrep OS
Sources/PhD        what is specific to PhD Workspace: its engine and the on-device model
phd                the server side of PhD Workspace, bundled into engine.js
tests              what test.mjs runs
```

- Each app shows its pages in WebKit from an address of its own (`techprep://app`, `phdworkspace://app`). No port is
  opened. A content rule and a security policy both stop the pages from reaching the internet.
- The pages save to `localStorage` as they do on the web. `PageScript.swift` copies the keys that matter to
  `storage.json`, and at launch the newer of the two is used.
- The websites know that they are in an app through one build setting: `lib/platform.ts` in TechPrep OS and
  `phd-workspace/src/platform.mjs` in PhD Workspace. Without it they are unchanged.
- PhD Workspace answers `/api/` requests in `Engine.swift`. It runs the code of `phd-workspace/src/worker.mjs` and
  `phd-workspace/scripts/scraper.mjs` in a page without a window, and gives it files, web pages and the model.

After a change to a website, build again to bring it to the apps. `--quick` skips the page build when only the Swift code
or the engine changed.

## Test

```bash
node macos/build.mjs --selftest
node macos/test.mjs
```

The tests start copies of the finished apps with a data folder of their own and use them like a person would: every page,
all 488 Python and R programs, exports, printing, backups, crashes and relaunches. University pages come from a stand-in,
so no site is contacted. Run one part with its name, such as `node macos/test.mjs phd:refresh`.
