/**
 * Fetches the files the Mac apps need to run with no network: the Python
 * runtime (Pyodide) with its allowlisted packages, the R add-on packages, and
 * the PhD workspace's two web fonts. They are the same files the websites load
 * from the same addresses at run time.
 *
 * Every file is pinned by SHA-256 in runtimes.lock.json and cached in
 * macos/.cache, so a rebuild downloads nothing.
 *
 *   node macos/fetch-runtimes.mjs           fetch whatever is missing
 *   node macos/fetch-runtimes.mjs --update  re-pin after changing a version below
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const cacheDir = path.join(here, ".cache");
const lockPath = path.join(here, "runtimes.lock.json");

export const PYODIDE_VERSION = "314.0.7";
/** R minor version of the installed webR package; package binaries are built per minor version. */
export const R_MINOR = "4.6";
const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const R_REPO_URL = `https://repo.r-wasm.org/bin/emscripten/contrib/${R_MINOR}/`;
const FONT_CSS_URL = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400..700&family=Inter:wght@400..800&display=swap";
/** Keep both lists in step with the allowlists in lib/curriculum.ts (base R and sqlite3 are built in). */
const PYTHON_PACKAGES = ["numpy", "pandas", "scipy", "scikit-learn", "statsmodels", "networkx"];
const R_PACKAGES = ["MASS", "Matrix", "survival", "jsonlite"];

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

async function download(url, headers = {}) {
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(120_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      failure = error;
    }
  }
  throw new Error(`Could not download ${url}: ${failure.message}`);
}

/** The packages and everything they depend on, from Pyodide's own index. */
function pythonClosure(index) {
  const found = new Map();
  const visit = (name) => {
    if (found.has(name)) return;
    const entry = index.packages[name];
    if (!entry) throw new Error(`Pyodide ${PYODIDE_VERSION} has no package named ${name}`);
    found.set(name, entry);
    entry.depends.forEach(visit);
  };
  PYTHON_PACKAGES.forEach(visit);
  return [...found.values()];
}

/** Records of a CRAN-style PACKAGES index, keyed by package name. */
function parseIndex(text) {
  const records = new Map();
  for (const block of text.split(/\n\s*\n/)) {
    const fields = Object.fromEntries(
      block.replace(/\n[ \t]+/g, " ").split("\n").filter((line) => line.includes(":"))
        .map((line) => [line.slice(0, line.indexOf(":")), line.slice(line.indexOf(":") + 1).trim()]),
    );
    if (fields.Package) records.set(fields.Package, { fields, block: block.trim() });
  }
  return records;
}

function rClosure(records) {
  const found = new Map();
  const visit = (name) => {
    if (found.has(name) || !records.has(name)) return; // Packages missing from the index ship with base R.
    found.set(name, records.get(name));
    const { Depends = "", Imports = "", LinkingTo = "" } = records.get(name).fields;
    for (const item of [Depends, Imports, LinkingTo].join(",").split(",")) visit(item.replace(/\(.*?\)/, "").trim());
  };
  R_PACKAGES.forEach(visit);
  return [...found.values()];
}

/** Resolves every file to fetch from the live indexes. Runs only when re-pinning. */
async function resolveFiles() {
  const files = [];
  const add = (name, url, data) => files.push({ path: name, url, bytes: data.length, sha256: sha256(data), data });

  const indexData = await download(`${PYODIDE_URL}pyodide-lock.json`);
  add("pyodide/pyodide-lock.json", `${PYODIDE_URL}pyodide-lock.json`, indexData);
  const wheels = pythonClosure(JSON.parse(indexData));
  const core = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip"];
  await Promise.all(core.map(async (name) => add(`pyodide/${name}`, PYODIDE_URL + name, await download(PYODIDE_URL + name))));
  await Promise.all(wheels.map(async (wheel) => {
    const data = await download(PYODIDE_URL + wheel.file_name);
    if (sha256(data) !== wheel.sha256) throw new Error(`${wheel.file_name} does not match the checksum in Pyodide's index`);
    add(`pyodide/${wheel.file_name}`, PYODIDE_URL + wheel.file_name, data);
  }));

  const records = rClosure(parseIndex((await download(`${R_REPO_URL}PACKAGES`)).toString("utf8")));
  await Promise.all(records.map(async ({ fields }) => {
    const data = await download(R_REPO_URL + fields.File);
    if (createHash("md5").update(data).digest("hex") !== fields.MD5sum) throw new Error(`${fields.File} does not match the checksum in the R package index`);
    add(`r-packages/${fields.File}`, R_REPO_URL + fields.File, data);
  }));
  // A repository index that lists only the packages stored here.
  const index = Buffer.from(`${records.map((record) => record.block).sort().join("\n\n")}\n`);
  add("r-packages/PACKAGES", "", index);

  // Google serves the variable WOFF2 files to browsers that support them.
  const css = (await download(FONT_CSS_URL, { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" })).toString("utf8");
  for (const family of ["DM Sans", "Inter"]) {
    const block = [...css.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face \{([^}]+)\}/g)].find((match) => match[1] === "latin" && match[2].includes(`'${family}'`));
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/.exec(block?.[2] ?? "")?.[1];
    if (!url) throw new Error(`Could not find the ${family} font file`);
    add(`fonts/${family.toLowerCase().replace(" ", "-")}-latin.woff2`, url, await download(url));
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function store(file, data) {
  const target = path.join(cacheDir, file.path);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(`${target}.part`, data);
  await rename(`${target}.part`, target);
}

export async function fetchRuntimes({ update = false } = {}) {
  let lock = update ? null : JSON.parse(await readFile(lockPath, "utf8").catch(() => "null"));
  if (!lock) {
    const files = await resolveFiles();
    await Promise.all(files.map((file) => store(file, file.data)));
    lock = {
      pyodide: PYODIDE_VERSION,
      r: R_MINOR,
      files: files.map(({ path: name, url, bytes, sha256: hash, data }) => ({
        path: name, ...(url ? { url } : { text: data.toString("utf8") }), bytes, sha256: hash,
      })),
    };
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
    return { fetched: files.length, files: lock.files };
  }
  if (lock.pyodide !== PYODIDE_VERSION || lock.r !== R_MINOR) throw new Error("runtimes.lock.json pins other versions. Run node macos/fetch-runtimes.mjs --update.");
  let fetched = 0;
  await Promise.all(lock.files.map(async (file) => {
    const existing = await readFile(path.join(cacheDir, file.path)).catch(() => null);
    if (existing && sha256(existing) === file.sha256) return;
    const data = file.url ? await download(file.url) : Buffer.from(file.text);
    if (sha256(data) !== file.sha256) throw new Error(`${file.path} does not match its pinned checksum`);
    await store(file, data);
    fetched++;
  }));
  return { fetched, files: lock.files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { fetched, files } = await fetchRuntimes({ update: process.argv.includes("--update") });
  const size = files.reduce((sum, file) => sum + file.bytes, 0) / 1048576;
  console.log(`${files.length} runtime files verified (${size.toFixed(1)} MB), ${fetched} downloaded.`);
}
