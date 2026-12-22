/** Starts a test copy of an app and talks to it (see SelfTest.swift). */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

/** Available to every function passed to app.run. */
const PAGE_TOOLS = `
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const wait = async (check, what = String(check), ms = 15000) => {
    const end = performance.now() + ms;
    let problem = "";
    while (performance.now() < end) {
      try { const value = await check(); if (value) return value; problem = ""; } catch (error) { problem = " (" + error.message + ")"; }
      await pause(30);
    }
    throw new Error("Timed out waiting for " + what + problem);
  };
  const expect = (condition, what) => { if (!condition) throw new Error(what); };
  const labelOf = (el) => (el.getAttribute("aria-label") ?? "") + " " + el.textContent;
  const all = (selector, text = "", root = document) => [...root.querySelectorAll(selector)].filter((el) => labelOf(el).includes(text));
  const one = (selector, text = "", root = document) => wait(() => all(selector, text, root)[0], selector + " " + text);
  const click = async (selector, text = "", root = document) => {
    const el = await wait(() => all(selector, text, root).find((item) => !item.disabled), "an enabled " + selector + " " + text);
    el.click();
    return el;
  };
  /** Sets a field the way typing does, so React sees the change. */
  const fill = (field, value) => {
    const type = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : field instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(type.prototype, "value").set.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const field = (text, root = document) => wait(() => {
    const label = [...root.querySelectorAll("label")].find((item) => item.textContent.trim().startsWith(text));
    return (label && (label.control ?? document.getElementById(label.htmlFor))) || root.querySelector('[aria-label="' + text + '"]');
  }, "the field " + text);
  /** Opens a page inside the running site, like clicking a link. */
  const visit = async (path) => {
    window.next.router.push(path);
    await wait(() => location.pathname === path.split("#")[0], "address " + path);
  };
`;

const buildDir = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), ".build/selftest");
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const same = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
};
export const truthy = (value, what) => { if (!value) throw new Error(what); };
/** Reads a JSON file of the app's data folder, or null when it is not there yet. */
export const readData = async (saved, name) => JSON.parse(await readFile(path.join(saved.data, name), "utf8").catch(() => "null"));
/** Waits until the save file holds the same value as the page, and that value is `ready`, and returns it. */
export async function onDisk(app, saved, key, ready = () => true) {
  for (let tries = 0; ; tries++) {
    const text = (await readData(saved, "storage.json"))?.values[key];
    if (text && text === (await app.run((name) => localStorage.getItem(name), key)) && ready(JSON.parse(text))) return JSON.parse(text);
    truthy(tries < 60, "the save file did not catch up with the page");
    await sleep(50);
  }
}

/** Uses the find bar: `word` is on the page at least twice. */
export async function findOnPage(app, word) {
  const match = `getSelection().toString().toLowerCase() === ${JSON.stringify(word)} && JSON.stringify(getSelection().getRangeAt(0).getBoundingClientRect())`;
  await app.menu("Find…");
  await app.send("find", { text: word });
  const first = await app.until(match);
  await app.menu("Find Next");
  await app.until(`${match} !== ${JSON.stringify(first)}`);
  await app.menu("Find Previous");
  await app.until(`${match} === ${JSON.stringify(first)}`);
  const found = await app.send("found");
  same(found.bar && found.status, "", "find bar");
  await app.send("find", { text: "no such words" });
  await sleep(300);
  same((await app.send("found")).status, "Not found", "find bar");
}

/**
 * A stand-in for the web. Test copies started with SELFTEST_WEB ask it for every https:// page.
 * `answer(url)` returns the page's HTML, { status, type, location, body }, or nothing for a missing page.
 */
export async function standInWeb(answer) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const url = request.url.slice(1);
    requests.push({ url, host: url.split("/")[0], at: Date.now(), headers: request.headers });
    const page = await answer(url) ?? { status: 404, body: "Not found" };
    const { status = 200, type = "text/html; charset=utf-8", location, body = "" } = typeof page === "string" ? { body: page } : page;
    response.writeHead(status, { "Content-Type": type, "Set-Cookie": "visitor=1; Path=/", ...(location ? { Location: location } : {}) }).end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { requests, env: { SELFTEST_WEB: `http://127.0.0.1:${server.address().port}` }, close: () => { server.closeAllConnections(); server.close(); } };
}

/** A data folder and web storage of its own, so tests never touch the user's work. */
export async function profile() {
  const data = await mkdtemp(path.join(os.tmpdir(), "mac-app-test-"));
  return { data, store: randomUUID(), remove: () => rm(data, { recursive: true, force: true }) };
}

const usedStores = new Set();
/** Deletes the web storage that test copies used. WebKit keeps it in the user's Library. */
export const removeStores = () => Promise.all([...usedStores].map((folder) => rm(folder, { recursive: true, force: true })));

export async function launch(name, { data, store }, { env = {}, ready = "true" } = {}) {
  usedStores.add(path.join(os.homedir(), "Library/WebKit", `local.namo.${name.toLowerCase().replaceAll(" ", "-")}.selftest`, "WebsiteDataStore", store));
  const child = spawn(path.join(buildDir, `${name}.app/Contents/MacOS/${name}`), [], {
    env: { ...process.env, SELFTEST_DATA: data, SELFTEST_STORE: store, ...env }, stdio: ["pipe", "pipe", "pipe"],
  });
  const waiting = new Map();
  let log = "";
  child.stderr.on("data", (chunk) => { log += chunk; });
  createInterface({ input: child.stdout }).on("line", (line) => {
    const answer = line.startsWith("{") ? JSON.parse(line) : null;
    const pending = answer && waiting.get(answer.id);
    if (!pending) return;
    waiting.delete(answer.id);
    if (answer.error) pending.reject(new Error(answer.error)); else pending.resolve(answer.value);
  });
  const exited = new Promise((resolve) => child.on("exit", (code, signal) => {
    for (const { reject } of waiting.values()) reject(new Error(`${name} ended (${code ?? signal})\n${log}`));
    resolve(code ?? signal);
  }));
  let last = 0;
  const send = (op, fields = {}) => new Promise((resolve, reject) => {
    const id = ++last;
    waiting.set(id, { resolve, reject });
    child.stdin.write(`${JSON.stringify({ id, op, ...fields })}\n`);
  });

  const app = {
    pid: child.pid, exited, send, log: () => log,
    state: () => send("state"),
    menu: (text) => send("menu", { text }),
    choose: (...files) => send("choose", { files }),
    agree: (yes) => send("agree", { yes }),
    js: (text, values, window) => send("js", { text, with: values ?? {}, window: window ?? 0 }),
    /** Runs a function in the page with PAGE_TOOLS in scope. */
    run: (fn, ...args) => send("js", { text: `${PAGE_TOOLS}\nconst result = await (${fn})(...args);\nreturn result instanceof Node ? null : result;`, with: { args }, window: 0 }),
    runIn: (window, fn, ...args) => send("js", { text: `${PAGE_TOOLS}\nconst result = await (${fn})(...args);\nreturn result instanceof Node ? null : result;`, with: { args }, window }),
    snap: (text, window) => send("snap", { text, window: window ?? 0 }),
    pdf: (text) => send("pdf", { text }),
    resize: (width, height) => send("resize", { width, height }),
    /** Polls a JavaScript expression in the page until it is truthy. */
    async until(expression, { timeout = 15_000, window = 0 } = {}) {
      const end = Date.now() + timeout;
      let problem = "";
      while (Date.now() < end) {
        try {
          const value = await app.js(`const value = (${expression}); return value instanceof Node ? true : value;`, {}, window);
          if (value) return value;
        } catch (error) { problem = error.message; }
        await sleep(60);
      }
      throw new Error(`Timed out waiting for: ${expression} ${problem}`);
    },
    async go(target, window = 0) {
      await app.js("window.__leaving = true;", {}, window).catch(() => {});
      await send("go", { text: target, window });
      await app.until(`!window.__leaving && document.readyState === 'complete' && (${app.ready})`, { window });
    },
    async quit() {
      await app.menu(`Quit ${name}`).catch(() => {});
      return Promise.race([exited, sleep(5000).then(() => { child.kill("SIGKILL"); return "did not quit"; })]);
    },
    kill: () => child.kill("SIGKILL"),
  };
  app.ready = ready;
  for (let tries = 0; !(await app.state()).windows.length; tries++) {
    if (tries > 100) throw new Error(`${name} opened no window\n${log}`);
    await sleep(50);
  }
  await app.until(`location.protocol !== 'about:' && document.readyState === 'complete' && (${ready})`).catch((error) => { app.kill(); throw error; });
  return app;
}
