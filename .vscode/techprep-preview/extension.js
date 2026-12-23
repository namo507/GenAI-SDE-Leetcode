const http = require("node:http");
const vscode = require("vscode");

const previewUrl = "http://localhost:3100";
let previewTerminal;

function isPreviewReady() {
  return new Promise((resolve) => {
    const request = http.get(previewUrl, (response) => {
      response.resume();
      resolve(response.statusCode >= 200 && response.statusCode < 400);
    });
    request.setTimeout(1000, () => request.destroy());
    request.on("error", () => resolve(false));
  });
}

async function waitForPreview() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await isPreviewReady()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function startPreview(workspaceFolder) {
  previewTerminal = vscode.window.createTerminal({
    name: "TechPrep Preview",
    cwd: workspaceFolder,
    hideFromUser: true,
  });
  previewTerminal.sendText("PORT=3100 node scripts/serve-static.mjs", true);
}

async function activate(context) {
  const enabled = vscode.workspace
    .getConfiguration("techprep")
    .get("autoPreview.enabled", false);
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

  if (!enabled || !workspaceFolder) {
    return;
  }

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("techprep.autoPreview.enabled")) {
        vscode.window.showInformationMessage(
          "TechPrep preview startup setting changed. Reopen this window to apply it.",
        );
      }
    }),
  );

  if (!(await isPreviewReady())) {
    startPreview(workspaceFolder);
  }

  if (await waitForPreview()) {
    await vscode.commands.executeCommand("simpleBrowser.show", previewUrl);
  } else {
    vscode.window.showWarningMessage(
      "TechPrep preview did not start. Run `PORT=3100 node scripts/serve-static.mjs` to inspect the error.",
    );
  }
}

function deactivate() {
  previewTerminal?.dispose();
}

module.exports = { activate, deactivate };
