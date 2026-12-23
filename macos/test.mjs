/**
 * Runs the packaged Mac apps through everything they must do, several parts at a time.
 *
 *   node macos/build.mjs --selftest     build the test copies first
 *   node macos/test.mjs                 run every part
 *   node macos/test.mjs techprep phd:refresh     run the parts whose names start with these
 */
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { profile, removeStores } from "./tests/driver.mjs";

const SUITES = ["phd", "techprep"];
/** More copies than this compete for the processor, and programs run into their time limit. */
const AT_ONCE = 3;
const wanted = process.argv.slice(2);

const queue = [];
for (const suite of SUITES) {
  const { default: { parts } } = await import(`./tests/${suite}.mjs`);
  for (const [name, run] of Object.entries(parts)) {
    const id = `${suite}:${name}`;
    if (!wanted.length || wanted.some((prefix) => id.startsWith(prefix))) queue.push({ id, run });
  }
}

let passed = 0;
const failures = [];
async function runPart({ id, run }) {
  const saved = await profile();
  const folder = await mkdtemp(path.join(os.tmpdir(), "mac-app-files-"));
  const lines = [];
  const started = performance.now();
  const check = async (name, body) => {
    const from = performance.now();
    try {
      const note = await body();
      passed++;
      lines.push(`  ok    ${name}${typeof note === "string" ? ` (${note})` : ""}  ${((performance.now() - from) / 1000).toFixed(1)} s`);
    } catch (error) {
      failures.push(`${id}: ${name}`);
      lines.push(`  FAIL  ${name}\n${error.message.replace(/^/gm, "        ")}`);
    }
  };
  try {
    await run({ check, saved, folder });
  } catch (error) {
    failures.push(`${id}: stopped early`);
    lines.push(`  FAIL  stopped early\n${error.stack.replace(/^/gm, "        ")}`);
  }
  console.log(`${id}  ${((performance.now() - started) / 1000).toFixed(0)} s\n${lines.join("\n")}`);
  await Promise.all([saved.remove(), rm(folder, { recursive: true, force: true })]);
}

await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let part = queue.shift(); part; part = queue.shift()) await runPart(part);
}));
await removeStores();
console.log(`\n${passed} checks passed, ${failures.length} failed${failures.length ? `:\n  ${failures.join("\n  ")}` : "."}`);
process.exit(failures.length ? 1 : 0);
