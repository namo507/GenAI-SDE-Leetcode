// Starts the PhD workspace's local server and opens it in VS Code's browser when this workspace opens.
// Opt in per workspace with "phdWorkspace.autoPreview.enabled": true in .vscode/settings.json.
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const vscode = require("vscode");

const PORT = 4178;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PREVIEW_URL = `${ORIGIN}/`;
// Build first so the preview always serves the current source. --watch runs the light hourly source monitor.
const START = `node scripts/build.mjs && PORT=${PORT} node scripts/dev.mjs --watch`;
const TERMINAL_NAME = "PhD Workspace preview";
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let base; // the phd-workspace folder
let terminal;
let watchdog;
let starting;
let stoppedByUser = false;
let failedStarts = 0;

/** "workspace" when the PhD workspace answers, "other" when another program holds the port, "none" when the port is free. */
function probe() {
  return new Promise((resolve) => {
    const request = http.get(`${ORIGIN}/api/refresh`, { headers: { accept: "application/json" } }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
      });
      response.on("end", () => {
        try {
          resolve(response.statusCode === 200 && "available" in JSON.parse(body) ? "workspace" : "other");
        } catch {
          resolve("other");
        }
      });
    });
    request.setTimeout(3000, () => request.destroy(new Error("timeout")));
    // A slow answer during a deep refresh is not a dead server: only a refused connection means the port is free.
    request.on("error", (error) => resolve(error.code === "ECONNREFUSED" ? "none" : "busy"));
  });
}

function httpOk(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 400);
    });
    request.setTimeout(1000, () => request.destroy());
    request.on("error", () => resolve(false));
  });
}

async function waitFor(states, seconds) {
  for (let elapsed = 0; elapsed < seconds * 2; elapsed += 1) {
    if (states.includes(await probe())) return true;
    await delay(500);
  }
  return false;
}

function startServer() {
  if (!terminal || terminal.exitStatus !== undefined) {
    terminal = vscode.window.createTerminal({
      name: TERMINAL_NAME,
      cwd: base,
      isTransient: true,
      iconPath: new vscode.ThemeIcon("globe"),
    });
  }
  terminal.sendText(START, true);
}

/** Resolves to true once the workspace answers, starting the server in a terminal if nothing is running. */
function ensureServer() {
  starting ??= (async () => {
    const state = await probe();
    if (state === "workspace" || state === "busy") return true;
    if (state === "other") {
      vscode.window.showWarningMessage(`Port ${PORT} is used by another program, so the PhD workspace preview cannot start.`);
      return false;
    }
    startServer();
    return waitFor(["workspace"], 90);
  })().finally(() => {
    starting = undefined;
  });
  return starting;
}

async function openPreview() {
  const commands = await vscode.commands.getCommands(true);
  if (commands.includes("workbench.action.browser.open")) {
    // reuseUrlFilter brings back the tab restored from the last session instead of opening a second one.
    await vscode.commands.executeCommand("workbench.action.browser.open", { url: PREVIEW_URL, reuseUrlFilter: ORIGIN });
  } else {
    await vscode.commands.executeCommand("simpleBrowser.show", PREVIEW_URL);
  }
}

async function reportFailure(message) {
  const choice = await vscode.window.showWarningMessage(message, "Show terminal", "Try again");
  if (choice === "Show terminal") terminal?.show();
  if (choice === "Try again") await showPreview();
}

async function showPreview() {
  stoppedByUser = false;
  failedStarts = 0;
  if (await ensureServer()) await openPreview();
  else await reportFailure("The PhD workspace preview did not start. The terminal shows the error.");
}

/** TechPrep's own auto preview opens localhost:3100 at startup too: open after it so this tab ends up in front. */
async function afterTechPrep() {
  if (!vscode.workspace.getConfiguration("techprep").get("autoPreview.enabled", false)) return;
  for (let attempt = 0; attempt < 30 && !(await httpOk("http://localhost:3100")); attempt += 1) await delay(500);
  await delay(1500);
}

/** Restarts the server when it stops (a crash, or a kill after a rebuild), unless the user closed its terminal. */
function startWatchdog() {
  if (watchdog) return;
  let misses = 0;
  watchdog = setInterval(async () => {
    if (stoppedByUser || starting || failedStarts >= 3) return;
    if ((await probe()) !== "none") {
      misses = 0;
      return;
    }
    misses += 1;
    if (misses < 2) return;
    misses = 0;
    if (await ensureServer()) {
      failedStarts = 0;
      return;
    }
    failedStarts += 1;
    if (failedStarts === 3) {
      await reportFailure("The PhD workspace preview stopped and could not restart. The terminal shows the error.");
    }
  }, 5000);
}

function stopWatchdog() {
  clearInterval(watchdog);
  watchdog = undefined;
}

/** Stops whatever PhD workspace server holds the port, including one started outside VS Code, then starts a fresh build. */
async function restartPreview() {
  const previous = terminal;
  terminal = undefined;
  previous?.dispose();
  if ((await probe()) === "workspace") {
    const pids = await new Promise((resolve) => {
      execFile("lsof", ["-nP", "-t", `-iTCP:${PORT}`, "-sTCP:LISTEN"], (error, stdout) => resolve(error ? [] : stdout.split(/\s+/).filter(Boolean)));
    });
    for (const pid of pids) {
      try {
        process.kill(Number(pid), "SIGTERM");
      } catch {
        // Already gone.
      }
    }
  }
  if (!(await waitFor(["none"], 10))) {
    await reportFailure(`Port ${PORT} did not free up, so the preview was not restarted.`);
    return;
  }
  await showPreview();
}

async function activate(context) {
  const root = vscode.workspace.workspaceFolders?.map((folder) => folder.uri.fsPath) ?? [];
  base = root.flatMap((folder) => [path.join(folder, "phd-workspace"), folder])
    .find((candidate) => fs.existsSync(path.join(candidate, "scripts", "dev.mjs")) && fs.existsSync(path.join(candidate, "src", "studio.jsx")));
  const missing = () => vscode.window.showWarningMessage("This window has no phd-workspace folder to preview.");
  context.subscriptions.push(
    vscode.commands.registerCommand("phdWorkspace.openPreview", () => (base ? showPreview().then(startWatchdog) : missing())),
    vscode.commands.registerCommand("phdWorkspace.restartPreview", () => (base ? restartPreview().then(startWatchdog) : missing())),
    vscode.window.onDidCloseTerminal((closed) => {
      if (closed === terminal) {
        terminal = undefined;
        stoppedByUser = true;
      }
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!base || !event.affectsConfiguration("phdWorkspace.autoPreview.enabled")) return;
      if (vscode.workspace.getConfiguration("phdWorkspace").get("autoPreview.enabled", false)) showPreview().then(startWatchdog);
      else stopWatchdog();
    }),
    { dispose: stopWatchdog },
  );
  if (!base || !vscode.workspace.getConfiguration("phdWorkspace").get("autoPreview.enabled", false)) return;
  const [ready] = await Promise.all([ensureServer(), afterTechPrep()]);
  if (ready) await openPreview();
  else await reportFailure("The PhD workspace preview did not start. The terminal shows the error.");
  startWatchdog();
}

function deactivate() {
  stopWatchdog();
  terminal?.dispose();
}

module.exports = { activate, deactivate };
