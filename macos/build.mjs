/**
 * Builds the two Mac apps from the same sources as the websites.
 *
 *   node macos/build.mjs                build both into macos/.build
 *   node macos/build.mjs techprep       build one of them: techprep or phd
 *   node macos/build.mjs --install      build both and move them to /Applications
 *   node macos/build.mjs --quick        reuse the last page build and only rebuild the shell
 *   node macos/build.mjs --selftest     build the copies that macos/test.mjs drives
 *
 * Needs Node and Apple's Command Line Tools. Xcode is not needed.
 */
import { spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as buildScript } from "esbuild";
import { browserAssets } from "../phd-workspace/scripts/build.mjs";
import { cacheDir, fetchRuntimes, R_MINOR } from "./fetch-runtimes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.dirname(here);
/** Hidden, so that Spotlight does not offer these copies next to the installed apps. */
const buildDir = path.join(here, ".build");
const VERSION = "1.0.0";
const MINIMUM_MACOS = "26.0";

const flags = new Set(process.argv.slice(2).filter((arg) => arg.startsWith("--")));
const picked = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));

const exists = (file) => access(file).then(() => true, () => false);
/** Copies share disk space with the original until one of them changes. */
const copy = (from, to) => cp(from, to, { recursive: true, mode: constants.COPYFILE_FICLONE });

/** Runs a command and returns its output. Throws with the output when it fails, unless `mayFail`. */
function run(command, args, { env, mayFail = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: repo, env: { ...process.env, ...env } });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output += chunk; });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 || mayFail ? resolve(output) : reject(new Error(`${path.basename(command)} failed:\n${output}`))));
  });
}

/* ---------- Pages ---------- */

async function techprepPages(target) {
  await rm(target, { recursive: true, force: true });
  await run(process.execPath, ["scripts/build-tokens.mjs"]);
  // Next.js can end with an error code after a complete export (it recommends updates that way), so the files decide.
  const output = await run(process.execPath, ["scripts/build-next.mjs"], {
    env: { NEXT_PUBLIC_DESKTOP: "1", NEXT_TELEMETRY_DISABLED: "1", STATIC_EXPORT: "1", STATIC_DIST_DIR: path.relative(repo, target) },
    mayFail: true,
  });
  for (const file of ["index.html", "dashboard.html", "404.html", "search.json", "workers/pyodide-worker.mjs"]) {
    if (!(await exists(path.join(target, file)))) throw new Error(`The page build did not write ${file}:\n${output}`);
  }
}

/** The Python and R runtimes, laid out as the pages expect them (see lib/platform.ts). */
async function techprepRuntimes(web) {
  const runtime = path.join(web, "runtime");
  const webr = path.join(repo, "node_modules/webr/dist");
  await copy(path.join(cacheDir, "pyodide"), path.join(runtime, "pyodide"));
  await copy(path.join(cacheDir, "r-packages"), path.join(runtime, "r-repo/bin/emscripten/contrib", R_MINOR));
  for (const name of ["R.js", "R.wasm", "libRblas.so", "libRlapack.so", "webr-worker.js", "vfs"]) await copy(path.join(webr, name), path.join(runtime, "webr", name));
}

async function phdPages(target) {
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  for (const [name, [, content]] of Object.entries(await browserAssets({ desktop: true }))) await writeFile(path.join(target, name), content);
}

/** The fonts, the public research data and the server code. Private files are never part of the app: they stay in its data folder. */
async function phdFiles(web) {
  const resources = path.dirname(web);
  const data = path.join(repo, "phd-workspace/data");
  await copy(path.join(cacheDir, "fonts"), path.join(web, "fonts"));
  for (const name of ["ranking", "programs", "faculty", "profile", "policies", "live/live"]) await copy(path.join(data, `${name}.json`), path.join(resources, `data/${name}.json`));
  await buildScript({
    entryPoints: [path.join(here, "phd/engine.mjs")], outfile: path.join(resources, "engine.js"), bundle: true, format: "iife", target: "es2022",
    legalComments: "none", logLevel: "warning", alias: { "node:fs/promises": path.join(here, "phd/files.mjs") },
    define: { "import.meta.url": '"file:///"', "process.env.OPENALEX_API_KEY": "undefined" },
    // The website's worker carries its pages inside it. The app serves them from its own folder.
    plugins: [{ name: "no-pages", setup: (builder) => {
      builder.onResolve({ filter: /generated-assets\.mjs$/ }, () => ({ path: "none", namespace: "no-pages" }));
      builder.onLoad({ filter: /.*/, namespace: "no-pages" }, () => ({ contents: "export default {};" }));
    } }],
  });
}

const APPS = {
  techprep: {
    name: "TechPrep OS", id: "local.namo.techprep-os", module: "TechPrepOS", sources: "TechPrep", category: "public.app-category.education",
    pages: techprepPages, addFiles: techprepRuntimes,
  },
  phd: {
    name: "PhD Workspace", id: "local.namo.phd-workspace", module: "PhDWorkspace", sources: "PhD", category: "public.app-category.productivity",
    pages: phdPages, addFiles: phdFiles,
  },
};

/* ---------- App bundle ---------- */

const xml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
function infoPlist(app, id) {
  const built = new Date().toISOString().slice(0, 16).replace(/\D/g, "").replace(/^(\d{8})/, "$1.");
  const values = {
    CFBundleName: app.name, CFBundleDisplayName: app.name, CFBundleIdentifier: id, CFBundleExecutable: app.name,
    CFBundlePackageType: "APPL", CFBundleShortVersionString: VERSION, CFBundleVersion: built, CFBundleIconFile: "AppIcon",
    CFBundleDevelopmentRegion: "en", CFBundleInfoDictionaryVersion: "6.0", LSMinimumSystemVersion: MINIMUM_MACOS,
    LSApplicationCategoryType: app.category, NSPrincipalClass: "NSApplication",
    NSHumanReadableCopyright: "Runs on this Mac. No account, no server.",
  };
  const entries = Object.entries(values).map(([key, value]) => `  <key>${key}</key><string>${xml(value)}</string>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
${entries.join("\n")}
  <key>NSHighResolutionCapable</key><true/>
</dict></plist>
`;
}

const swiftFiles = async (folder) => (await readdir(folder)).filter((name) => name.endsWith(".swift")).map((name) => path.join(folder, name));

async function compile(app, target, selftest) {
  const files = [...await swiftFiles(path.join(here, "Sources/Shared")), ...await swiftFiles(path.join(here, "Sources", app.sources))];
  if (selftest) files.push(...await swiftFiles(path.join(here, "tests")));
  const arch = process.arch === "arm64" ? "arm64" : "x86_64";
  const options = ["-O", "-swift-version", "6", "-target", `${arch}-apple-macosx${MINIMUM_MACOS}`, "-module-name", app.module, ...(selftest ? ["-D", "SELFTEST"] : [])];
  const output = await run("swiftc", [...options, ...files, "-o", target]);
  if (output.trim()) console.log(output.trim());
}

/** The icon only changes with its artwork, so it is drawn once. */
async function icon(key) {
  const artwork = path.join(here, "icons", `${key}.svg`);
  const tool = path.join(here, "make-icon.swift");
  const target = path.join(buildDir, "icons", `${key}.icns`);
  const made = await stat(target).catch(() => null);
  if (made && made.mtimeMs > Math.max(...(await Promise.all([artwork, tool].map((file) => stat(file)))).map((file) => file.mtimeMs))) return target;
  const folder = path.join(buildDir, "icons", `${key}.iconset`);
  await mkdir(folder, { recursive: true });
  await run("swiftc", [tool, "-o", path.join(buildDir, "icons", `make-${key}`)]);
  await run(path.join(buildDir, "icons", `make-${key}`), [artwork, folder]);
  await run("iconutil", ["--convert", "icns", "--output", target, folder]);
  return target;
}

async function buildApp(key) {
  const app = APPS[key];
  const selftest = flags.has("--selftest");
  const web = path.join(buildDir, `${key}-web`);
  const outDir = selftest ? path.join(buildDir, "selftest") : buildDir;
  const bundle = path.join(outDir, `${app.name}.app`);
  // Assembled under another name, so a failed build never leaves half an app behind.
  const draft = path.join(outDir, `${key}.partial`);
  const contents = path.join(draft, "Contents");
  await rm(draft, { recursive: true, force: true });
  await mkdir(path.join(contents, "MacOS"), { recursive: true });
  await mkdir(path.join(contents, "Resources"), { recursive: true });

  const [icns] = await Promise.all([
    icon(key),
    compile(app, path.join(contents, "MacOS", app.name), selftest),
    flags.has("--quick") && await exists(web) ? null : app.pages(web),
  ]);
  await copy(web, path.join(contents, "Resources/web"));
  await app.addFiles?.(path.join(contents, "Resources/web"));
  await copy(icns, path.join(contents, "Resources/AppIcon.icns"));
  await writeFile(path.join(contents, "Info.plist"), infoPlist(app, selftest ? `${app.id}.selftest` : app.id));
  // Signed for this Mac only. There is no developer account behind it.
  await run("codesign", ["--force", "--sign", "-", draft]);
  await rm(bundle, { recursive: true, force: true });
  await rename(draft, bundle);
  await run("codesign", ["--verify", "--strict", bundle]);
  console.log(`Built ${path.relative(repo, bundle)}`);
  if (flags.has("--install") && !selftest) await install(app, bundle);
}

/** The old version stays until the new one is in place. */
async function install(app, bundle) {
  const target = path.join("/Applications", `${app.name}.app`);
  const running = await run("pgrep", ["-f", `${target}/Contents/MacOS/`], { mayFail: true });
  if (running.trim()) throw new Error(`${app.name} is open. Quit it and run this again.`);
  if (await exists(target)) {
    const id = /<key>CFBundleIdentifier<\/key><string>([^<]+)/.exec(await readFile(path.join(target, "Contents/Info.plist"), "utf8"))?.[1];
    if (id !== app.id) throw new Error(`${target} is a different app, so it was left alone.`);
  }
  const [next, old] = ["new", "old"].map((name) => path.join("/Applications", `.${app.name} ${name}.app`));
  await rm(next, { recursive: true, force: true });
  await copy(bundle, next);
  if (await exists(target)) await rename(target, old);
  await rename(next, target);
  await Promise.all([old, bundle].map((folder) => rm(folder, { recursive: true, force: true })));
  console.log(`Installed ${target}`);
}

const keys = picked.length ? picked : Object.keys(APPS);
for (const key of keys) if (!APPS[key]) throw new Error(`Unknown app "${key}". Use ${Object.keys(APPS).join(" or ")}.`);
const { fetched } = await fetchRuntimes();
if (fetched) console.log(`Downloaded ${fetched} runtime files.`);
await Promise.all(keys.map(buildApp));
