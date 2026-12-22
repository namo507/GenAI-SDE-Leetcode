/** What TechPrep OS must do as a Mac app. Each part starts its own copy and runs beside the others. */
import { execFile } from "node:child_process";
import { readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { findOnPage, launch, onDisk, same, sleep, truthy } from "./driver.mjs";

const NAME = "TechPrep OS";
const KEY = "techprep-os:progress:v1";
const repo = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const web = path.join(repo, "macos/.build/techprep-web");
/** React has taken over the page, so buttons work. */
const READY = "Object.keys(document.querySelector('#main') ?? {}).some((key) => key.startsWith('__react'))";
const open = (saved, options) => launch(NAME, saved, { ready: READY, ...options });
const share = (list, part, parts) => list.filter((_, index) => index % parts === part);

async function pagePaths() {
  const files = (await readdir(web, { recursive: true })).filter((name) => name.endsWith(".html") && !/^(404|_not-found)/.test(name));
  return files.map((name) => (name === "index.html" ? "/" : `/${name.slice(0, -5)}`)).sort();
}

/** Runs the program in a code panel and returns the verdict shown with the end of the output. */
async function runCode(root, lang, button) {
  /* global wait, all */
  const tab = await wait(() => all("[role=tab]", "", root).find((item) => item.textContent.trim() === lang), `${lang} tab`);
  if (tab.getAttribute("aria-selected") !== "true") tab.click();
  await wait(() => root.querySelectorAll("textarea").length === 1 && root.querySelector("textarea").id.endsWith(`-${lang.toLowerCase()}`), `${lang} editor`);
  const start = await wait(() => all("button", "", root).find((item) => item.textContent.trim() === button && !item.disabled), button);
  const before = root.querySelector(".tp-runner__verdict");
  start.click();
  // A new run removes the old verdict, so a different element means this run has ended.
  const verdict = await wait(() => {
    const now = root.querySelector(".tp-runner__verdict");
    return now && now !== before && !start.disabled && now;
  }, `${lang}: ${button}`, 100_000);
  return `${verdict.textContent} ${root.querySelector(".tp-runner__out")?.textContent.trim().slice(-300)}`;
}

const parts = {};

/* ---------- Every page ---------- */

for (let part = 0; part < 3; part++) {
  parts[`pages ${part + 1}/3`] = async ({ check, saved }) => {
    const app = await open(saved);
    const paths = share(await pagePaths(), part, 3);
    await check(`${paths.length} pages load with a heading and no errors`, async () => {
      const bad = [];
      for (const page of paths) {
        await app.go(page);
        const found = await app.run(() => ({ heading: document.querySelector("h1")?.textContent, problems: window.__problems, outside: performance.getEntriesByType("resource").map((entry) => entry.name).filter((name) => !name.startsWith("techprep://app/") && !name.startsWith("data:")) }));
        if (!found.heading || found.problems.length || found.outside.length) bad.push(`${page} ${JSON.stringify(found)}`);
      }
      if (bad.length) throw new Error(`${bad.length} pages:\n${bad.slice(0, 8).join("\n")}`);
    });
    await app.quit();
  };
}

/* ---------- Every program ---------- */

for (let part = 0; part < 3; part++) {
  parts[`programs ${part + 1}/3`] = async ({ check, saved }) => {
    const app = await open(saved);
    const lessons = share((await pagePaths()).filter((page) => page.startsWith("/learn/")), part, 3);
    let ran = 0;
    let slowest = [0, ""];
    await check(`${lessons.length} lessons: Python and R programs match and pass their tests`, async () => {
      const bad = [];
      await app.go("/topics");
      for (const lesson of lessons) {
        const results = await app.run(async (target, source) => {
          /* global visit, one */
          const runCode = new Function("wait", "all", `return ${source}`)(wait, all);
          await visit(target);
          await one("h1");
          await wait(() => document.querySelector("#practice"), "the lesson");
          const runner = document.querySelector("section .tp-runner:not(details)") ?? document.querySelector(".tp-runner:not(details)");
          if (!runner) return [];
          const results = [];
          for (const lang of ["Python", "R"]) for (const button of ["Run", "Run tests"]) results.push([lang, button, await runCode(runner, lang, button)]);
          return results;
        }, lesson, runCode.toString());
        for (const [lang, button, verdict] of results) {
          ran++;
          const seconds = Number(/\(([\d.]+) s\)/.exec(verdict)?.[1]);
          if (seconds > slowest[0]) slowest = [seconds, `${lesson} ${lang} ${button}`];
          if (!verdict.startsWith(button === "Run" ? "Output matches" : "All tests passed")) bad.push(`${lesson} ${lang} ${button}: ${verdict}`);
        }
      }
      if (bad.length) throw new Error(`${bad.length} of ${ran} runs:\n${bad.slice(0, 8).join("\n")}`);
      truthy(ran > 0, "no programs were found");
      return `${ran} runs, slowest ${slowest[0]} s: ${slowest[1]}`;
    });
    // webR warns about its message channel and about index formats the bundled R repository does not have.
    await check("nothing was blocked or missing", async () => same(JSON.stringify(await app.run(() => window.__problems.filter((text) => !text.startsWith("console.warn")))), "[]", "problems"));
    await app.quit();
  };
}

let practiceItems;
const practice = () => (practiceItems ??= promisify(execFile)(process.execPath, ["--import", "tsx", "macos/tests/practice-items.ts"], { cwd: repo, maxBuffer: 1e8 }).then(({ stdout }) => JSON.parse(stdout)));

for (let part = 0; part < 2; part++) {
  parts[`practice ${part + 1}/2`] = async ({ check, saved }) => {
    const { code, sql } = await practice();
    const app = await open(saved);
    const problems = share(code, part, 2);
    await app.go("/practice#coding");
    await check(`${problems.length} coding problems accept their Python and R solutions`, async () => {
      const bad = await app.run(async (list, source) => {
        /* global fill */
        const runCode = new Function("wait", "all", `return ${source}`)(wait, all);
        const bad = [];
        for (const problem of list) {
          const card = await wait(() => document.querySelector(`article[aria-labelledby="${problem.id}-title"]`), problem.id);
          const runner = card.querySelector("details.tp-runner");
          runner.open = true;
          for (const lang of ["Python", "R"]) {
            const tab = all("[role=tab]", "", runner).find((item) => item.textContent.trim() === lang);
            tab.click();
            const editor = await wait(() => runner.querySelectorAll("textarea").length === 1 && [...runner.querySelectorAll("textarea")].find((item) => item.id.endsWith(`-${lang.toLowerCase()}`)), "editor");
            fill(editor, problem[lang]);
            const verdict = await runCode(runner, lang, "Run tests");
            if (!verdict.startsWith("All tests passed")) bad.push(`${problem.id} ${lang}: ${verdict}`);
          }
        }
        return bad;
      }, problems, runCode.toString());
      if (bad.length) throw new Error(bad.join("\n"));
    });
    await app.go("/dashboard");
    await app.go("/practice#sql");
    const drills = share(sql, part, 2);
    await check(`${drills.length} SQL drills accept their solutions`, async () => {
      const bad = await app.run(async (list) => {
        /* global click */
        const bad = [];
        for (const drill of list) {
          const card = await wait(() => document.querySelector(`article[aria-labelledby="${drill.id}-title"]`), drill.id);
          fill(card.querySelector("textarea"), drill.solution);
          (await wait(() => all("label", "Certain", card)[0], "confidence")).click();
          await click("button", "Check answer", card);
          const verdict = await wait(() => card.querySelector(`#${CSS.escape(`${drill.id}-verdict`)}`), "a verdict", 60_000);
          if (!verdict.textContent.startsWith("Correct")) bad.push(`${drill.id}: ${verdict.textContent}`);
        }
        return bad;
      }, drills);
      if (bad.length) throw new Error(bad.join("\n"));
    });
    await app.quit();
  };
}

/* ---------- Running code by hand ---------- */

parts["code limits"] = async ({ check, saved }) => {
  const app = await open(saved);
  const run = (lang, source) => app.run(async (lang, source, helper) => {
    const runCode = new Function("wait", "all", `return ${helper}`)(wait, all);
    const runner = await one(".tp-runner");
    all("[role=tab]", "", runner).find((item) => item.textContent.trim() === lang).click();
    const editor = await wait(() => runner.querySelectorAll("textarea").length === 1 && [...runner.querySelectorAll("textarea")].find((item) => item.id.endsWith(`-${lang.toLowerCase()}`)), "editor");
    fill(editor, source);
    return runCode(runner, lang, "Run");
  }, lang, source, runCode.toString());
  await app.go("/learn/foundations/python-r-idioms");
  await check("a package outside the list is refused", async () => truthy((await run("Python", "import requests\nprint('no')")).includes("Import not allowed here: requests"), "no refusal"));
  await check("a packaged library loads on demand", async () => truthy((await run("Python", "import numpy as np\nprint(int(np.arange(4).sum()))")).endsWith("6"), "numpy gave no 6"));
  await check("an R package loads on demand", async () => {
    const out = await run("R", "library(survival)\nlibrary(MASS)\ncat(nrow(lung), nrow(Boston))");
    truthy(out.endsWith("228 506"), out);
  });
  await check("endless printing stops at the output limit", async () => truthy((await run("Python", "while True:\n    print('spam')")).includes("output limit"), "no limit"));
  await check("an endless loop stops at the time limit", async () => truthy((await run("Python", "while True:\n    pass")).includes("time limit"), "no limit"));
  await check("Stop ends an R program at once", async () => {
    const verdict = await app.run(async () => {
      const runner = await one(".tp-runner");
      all("[role=tab]", "", runner).find((item) => item.textContent.trim() === "R").click();
      const editor = await wait(() => runner.querySelectorAll("textarea").length === 1 && runner.querySelector("textarea[id$='-r']"), "editor");
      fill(editor, "cat('start\\n')\nrepeat {}");
      all("button", "", runner).find((item) => item.textContent.trim() === "Run").click();
      await wait(() => runner.querySelector(".tp-runner__status")?.textContent.includes("Running"), "running", 30_000);
      await pause(500);
      await click("button", "Stop", runner);
      return (await wait(() => runner.querySelector(".tp-runner__verdict"), "a verdict", 3000)).textContent;
    });
    truthy(verdict.includes("Stopped before the program finished"), verdict);
  });
  await app.quit();
};

/* ---------- Studying ---------- */

parts.studying = async ({ check, saved, folder }) => {
  const app = await open(saved);
  const progress = () => app.run((key) => JSON.parse(localStorage.getItem(key)), KEY);
  await check("setting up the plan opens today's page", async () => {
    await app.run(async () => {
      /* global field */
      fill(await field("Main target role"), "ml-engineer");
      (await field("Data engineer")).click();
      await click("button", "Start my 16 weeks");
      await wait(() => location.pathname === "/dashboard" && document.querySelector("h1")?.textContent === "Week 1 · Day 1", "today");
      await one("*", "ML engineer · Data engineer");
    });
    same((await progress()).settings.onboarded, true, "onboarded");
  });
  await check("ELI5 and Senior explanations switch", () => app.run(async () => {
    await visit("/learn/dsa/sliding-window");
    const senior = await click("[aria-label*='Explanation depth'] button, [role=group] button", "Senior");
    await wait(() => senior.getAttribute("aria-pressed") === "true");
    await one("h3, h4", "Trade-offs");
  }));
  await check("the animated diagram steps and plays", () => app.run(async () => {
    const flow = await one(".tp-flow");
    await click("button", "Next step", flow);
    await wait(() => flow.textContent.includes("Step 2 of"));
    await click("button", "Reset", flow);
    fill(await field("Speed", flow), "2");
    await click("button", "Play", flow);
    await wait(() => flow.textContent.includes("Step 2 of"), "the next step", 5000);
    await click("button", "Pause", flow);
  }));
  await check("a practice answer is graded and scheduled for review", async () => {
    await app.run(async () => {
      const card = await one("section[aria-labelledby='practice'] article");
      all("label", "Fairly sure", card)[0].click();
      await click("button", "Reveal answer", card);
      await click("button", "Not yet", card);
      await one("*", "In spaced review, next due");
    });
    same(Object.keys((await progress()).reviews).length, 1, "topics in review");
  });
  await check("a day's status and minutes are kept", async () => {
    await app.run(async () => {
      await visit("/roadmap/w01-d02");
      await click("button", "Done");
      fill(await field("Minutes spent"), "50");
      await click("button", "Save minutes");
      await visit("/roadmap");
      await wait(() => document.querySelector("#w01-d02 .tp-day")?.dataset.status === "done", "the finished day");
    });
    same((await progress()).days["w01-d02"].minutesSpent, 50, "minutes");
  });
  await check("a mock interview is scored", () => app.run(async () => {
    await visit("/interviews");
    const loop = await wait(() => all("li.tp-card", "30-minute mixed warm-up")[0], "the warm-up");
    await click("button", "Start loop", loop);
    for (let round = 0; round < 3; round++) {
      await wait(() => all("label", "Solid")[0]?.click() ?? all("label", "Solid").length, "Solid");
      await click("button", round < 2 ? "Next round" : "Finish and save the loop");
      await pause(100);
    }
    await wait(() => document.querySelector("table")?.textContent.includes("30-minute mixed warm-up"), "the result");
  }));
  await check("an experiment runs, compares and saves", async () => {
    await app.run(async () => {
      await visit("/labs/gradient-descent");
      await click("button", "Explore without recording a prediction");
      await click("button", "Pin current baseline");
      fill(await field("Learning rate"), "1.5");
      await one("table", "Pinned baseline compared with current inputs").catch(() => one("caption", "Pinned baseline compared with current inputs"));
      fill(await field("What changed your mind"), "Crossing the optimum can still converge.");
      await click("button", "Save experiment");
      await one("*", "saved on this Mac");
    });
    truthy((await progress()).labNotes["gradient-descent"], "no saved experiment");
  });
  await check("an explanation in your own words is saved", async () => {
    await app.run(async () => {
      await visit("/learn/foundations/linear-algebra-geometry");
      fill(await field("Explain it to a curious child"), "A vector is an ordered list of steps.");
      fill(await field("Name the assumption"), "Same order and units.");
      fill(await field("Find where it breaks"), "A zero arrow has no direction.");
      await click("button", "Save explanation");
      await one("[role=status]", "Explanation saved on this Mac");
    });
    same(Object.keys((await progress()).reflections).length, 1, "reflections");
  });
  await check("glossary, topics and coding filters work", () => app.run(async () => {
    await visit("/glossary");
    fill(await field("Search terms and definitions"), "sliding window");
    await wait(() => all("[role=status]").some((item) => /^1 of \d+ terms$/.test(item.textContent)), "one term");
    await visit("/topics");
    fill(await field("Filter topics by title or summary"), "hashing");
    await click("a", "Arrays, strings and hashing");
    await wait(() => location.pathname === "/learn/dsa/hashing-patterns", "the lesson");
    await click("button", "Explain like I'm 5");
    const tour = await one("[role=group][aria-label*=walkthrough]");
    await click("button", "Next step", tour);
    await wait(() => /Step 2 of/.test(tour.textContent));
    await visit("/practice#coding");
    await wait(() => all("[role=status]").some((item) => /^32 of 32 problems/.test(item.textContent)), "the problems");
    fill(await field("Difficulty"), "advanced");
    await wait(() => all("[role=status]").some((item) => /^\d+ of 32 problems/.test(item.textContent) && !item.textContent.startsWith("32 of")), "fewer problems");
  }));
  await check("analytics counts the work above", () => app.run(async () => {
    await visit("/analytics");
    await one("h2, h3", "Calibration");
    await click("button", "Show data table");
    await one("table");
  }));
  await check("the page reports no errors", async () => same(JSON.stringify(await app.run(() => window.__problems)), "[]", "problems"));
  await check("progress exports to a file and imports again", async () => {
    await app.go("/settings");
    await app.choose(`${folder}/`);
    await app.run(() => click("button", "Export progress"));
    let file;
    for (let tries = 0; tries < 50 && !file; tries++) { await sleep(100); [file] = (await readdir(folder)).filter((name) => /^techprep-os-progress-\d{4}-\d{2}-\d{2}\.json$/.test(name)); }
    truthy(file, "no exported file");
    await sleep(200);
    const exported = JSON.parse(await readFile(path.join(folder, file), "utf8"));
    same(exported.days["w01-d02"].minutesSpent, 50, "exported minutes");
    exported.days["w01-d02"].minutesSpent = 75;
    await writeFile(path.join(folder, "edited.json"), JSON.stringify(exported));
    await app.choose(path.join(folder, "edited.json"));
    await app.run(async () => { document.querySelector("input[type=file]").click(); await one("*", "Import complete"); });
    same((await progress()).days["w01-d02"].minutesSpent, 75, "imported minutes");
    await writeFile(path.join(folder, "bad.json"), '{"version": 99}');
    await app.choose(path.join(folder, "bad.json"));
    await app.run(async () => { document.querySelector("input[type=file]").click(); await one("*", "Import failed"); });
  });
  await check("erasing everything also clears the save file", async () => {
    await app.run(async () => {
      await click("button", "Reset progress");
      await click("button", "Yes, erase everything");
      await one("*", "Progress erased");
    });
    same(Object.keys((await onDisk(app, saved, KEY)).days).length, 0, "days on disk");
  });
  await app.quit();
};

/* ---------- Animated lessons ---------- */

parts.lessons = async ({ check, saved, folder }) => {
  const app = await open(saved);
  await app.go("/watch/sliding-window");
  await check("the narrator uses a natural voice and captions follow it", async () => {
    const result = await app.run(async () => {
      const voices = await wait(() => document.querySelector("select[aria-label=Voice]"), "the voice list");
      const names = [...voices.options].map((option) => option.value);
      await click(".tp-player__overlay button", "Play lesson");
      await wait(() => __spoken.some((entry) => entry.ended && entry.words > 3), "a spoken line", 30_000);
      const highlighted = document.querySelector(".tp-player__word, .tp-player__said");
      await click("button", "Pause lesson");
      return { names, first: __spoken[0], highlighted: Boolean(highlighted), lines: __spoken.length };
    });
    same(result.first.voice, "Samantha", "voice");
    same(new Set(result.names).size, result.names.length, "voices listed once");
    truthy(result.highlighted, "no caption word was highlighted");
    return `${result.names.length} voices, ${result.lines} lines spoken`;
  });
  await check("another voice and speed can be chosen", async () => {
    const spoken = await app.run(async () => {
      fill(document.querySelector("select[aria-label=Voice]"), "Daniel");
      fill(await field("Playback speed"), "1.5");
      const before = __spoken.length;
      await click("button", "Play lesson");
      await wait(() => __spoken.length > before, "a new line");
      const line = __spoken.at(-1);
      await click("button", "Pause lesson");
      return { ...line, stored: localStorage.getItem("techprep-os:voice") };
    });
    same(`${spoken.voice} ${spoken.rate} ${spoken.stored}`, "Daniel 1.5 Daniel", "voice, speed and saved voice");
  });
  await check("chapters, captions and slides move the player", () => app.run(async () => {
    const chapters = () => all(".tp-chapters button");
    chapters()[4].click();
    await wait(() => chapters()[4].getAttribute("aria-current") === "step");
    await click("button", "Previous chapter");
    await wait(() => chapters()[3].getAttribute("aria-current") === "step");
    await click("button", "Captions");
    await wait(() => !document.querySelector(".tp-player__caption"));
    await click("button", "Play from chapter 3:");
    await wait(() => chapters()[2].getAttribute("aria-current") === "step");
  }));
  await check("full screen opens and closes", () => app.run(async () => {
    await click("button", "Full screen");
    await wait(() => document.fullscreenElement?.classList.contains("tp-player"), "full screen");
    await pause(1200);
    await click("button", "Exit full screen");
    await wait(() => !document.fullscreenElement, "the normal view");
  }));
  await check("the checkpoint question is graded", () => app.run(async () => {
    const card = await one("section[aria-labelledby=film-check]");
    all("label", "Stay at 2, because the old a is outside the window", card)[0].click();
    all("label", "Fairly sure", card)[0].click();
    await click("button", "Check answer", card);
    await one("*", "Correct", card);
  }));
  await check("the handout prints to PDF", async () => {
    const file = path.join(folder, "handout.pdf");
    await app.run(() => wait(() => all(".tp-deck__slide").length === 12, "12 slides"));
    await sleep(300);
    await app.pdf(file);
    let size = 0;
    for (let tries = 0; tries < 100; tries++) {
      await sleep(100);
      const now = await stat(file).then((info) => info.size, () => 0);
      if (now && now === size) break;
      size = now;
    }
    truthy(size > 20_000, `the PDF has ${size} bytes`);
    return `${Math.round(size / 1024)} KB`;
  });
  await check("the lesson library and pattern finder filter", () => app.run(async () => {
    await visit("/watch");
    await wait(() => all("[role=status]").some((item) => /^124 of 124 lessons/.test(item.textContent)), "all lessons");
    fill(await field("Find a lesson"), "behavioral stories");
    await wait(() => all("[role=status]").some((item) => /^1 of 124 lessons/.test(item.textContent)), "one lesson");
    await visit("/watch/patterns");
    fill(await field("What do you notice in the problem?"), "contiguous");
    await one("h3", "A sliding window");
  }));
  await check("the page reports no errors", async () => same(JSON.stringify(await app.run(() => window.__problems)), "[]", "problems"));
  await app.quit();
};

/* ---------- Saved work ---------- */

parts.saving = async ({ check, saved, folder }) => {
  const file = path.join(saved.data, "storage.json");
  const fileMinutes = async () => JSON.parse(JSON.parse(await readFile(file, "utf8")).values[KEY]).settings.minutesPerDay;
  const minutes = (app, window = 0) => app.runIn(window, (key) => JSON.parse(localStorage.getItem(key))?.settings.minutesPerDay, KEY);
  /** Changes a real setting through the page. */
  const setMinutes = (app, value) => app.run(async (value) => {
    if (location.pathname !== "/settings") await visit("/settings");
    const input = await field("Minutes per day");
    input.focus();
    fill(input, String(value));
    input.blur();
    await wait(() => JSON.parse(localStorage.getItem("techprep-os:progress:v1"))?.settings.minutesPerDay === value, "the setting");
  }, value);

  let app = await open(saved);
  await check("a change reaches the save file, readable only by you", async () => {
    await setMinutes(app, 75);
    same((await onDisk(app, saved, KEY)).settings.minutesPerDay, 75, "minutes on disk");
    same((await stat(file)).mode & 0o777, 0o600, "file permissions");
    same((await stat(saved.data)).mode & 0o777, 0o700, "folder permissions");
  });
  await check("a change made just before quitting is kept", async () => {
    await setMinutes(app, 80);
    same(await app.quit(), 0, "exit code");
    same(await fileMinutes(), 80, "minutes on disk");
  });
  await check("work is there after a relaunch", async () => {
    app = await open(saved);
    same(await minutes(app), 80, "minutes");
    await app.quit();
  });
  await check("the save file alone restores everything", async () => {
    saved = { ...saved, store: crypto.randomUUID() }; // As if WebKit had cleared its own storage.
    app = await open(saved);
    same(await minutes(app), 80, "minutes");
    await setMinutes(app, 95);
  });
  await check("work done right before a crash is recovered", async () => {
    // The page's own copy is newer than the file.
    same((await onDisk(app, saved, KEY)).settings.minutesPerDay, 95, "minutes on disk");
    const before = await readFile(file, "utf8");
    await setMinutes(app, 100);
    await onDisk(app, saved, KEY);
    await sleep(1500); // WebKit writes its own copy a moment later.
    app.kill();
    await app.exited;
    await writeFile(file, before);
    app = await open(saved);
    same(await minutes(app), 100, "minutes");
    same((await onDisk(app, saved, KEY)).settings.minutesPerDay, 100, "minutes on disk");
  });
  await check("two windows stay in step", async () => {
    await app.menu("New Window");
    for (let tries = 0; (await app.state()).windows.length < 2; tries++) { truthy(tries < 50, "no second window"); await sleep(50); }
    await app.until(`location.protocol !== 'about:' && ${READY}`, { window: 1 });
    await setMinutes(app, 110);
    await app.runIn(1, () => wait(() => JSON.parse(localStorage.getItem("techprep-os:progress:v1"))?.settings.minutesPerDay === 110, "the other window's change"));
    await app.send("close", { window: 1 });
    for (let tries = 0; (await app.state()).windows.length > 1; tries++) { truthy(tries < 50, "the window did not close"); await sleep(50); }
    await setMinutes(app, 115);
    same((await onDisk(app, saved, KEY)).settings.minutesPerDay, 115, "minutes on disk");
  });
  await check("a backup can be made and restored", async () => {
    const backup = path.join(folder, "backup.json");
    await app.choose(backup);
    await app.menu("Back Up Data…");
    await sleep(300);
    await setMinutes(app, 45);
    await app.choose(backup);
    await app.menu("Restore from Backup…");
    await app.until(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).settings.minutesPerDay === 115`);
    const kept = (await readdir(path.join(saved.data, "Backups"))).find((name) => name.startsWith("Before restore"));
    same(JSON.parse(JSON.parse(await readFile(path.join(saved.data, "Backups", kept), "utf8")).values[KEY]).settings.minutesPerDay, 45, "the replaced data");
  });
  await check("a file that is not a backup changes nothing", async () => {
    await writeFile(path.join(folder, "other.json"), '{"hello": 1}');
    await app.choose(path.join(folder, "other.json"));
    await app.menu("Restore from Backup…");
    await sleep(400);
    truthy((await app.state()).alerts.some((text) => text.includes("not a TechPrep OS backup")), "no explanation");
    same(await minutes(app), 115, "minutes");
    await app.quit();
  });
  await check("a damaged save file falls back to the last daily backup", async () => {
    const day = path.join(saved.data, "Backups", "2026-01-02.json");
    await writeFile(day, await readFile(file));
    for (const name of await readdir(path.join(saved.data, "Backups"))) if (/^\d{4}-\d{2}-\d{2}\.json$/.test(name) && name !== "2026-01-02.json") await rm(path.join(saved.data, "Backups", name));
    await writeFile(file, '{"app": "TechPrep OS", "revi');
    saved = { ...saved, store: crypto.randomUUID() };
    app = await open(saved);
    same(await minutes(app), 115, "minutes");
    truthy((await app.state()).alerts.some((text) => text.includes("The last backup (2026-01-02)")), "no explanation");
    truthy((await readdir(saved.data)).some((name) => name.startsWith("storage damaged")), "the damaged file was not kept");
  });
  await check("the page recovers when its process dies", async () => {
    await setMinutes(app, 120);
    await onDisk(app, saved, KEY);
    await app.js("window.__old = true;");
    await app.send("crash");
    await app.until(`!window.__old && location.protocol !== 'about:' && ${READY}`);
    same(await minutes(app), 120, "minutes");
  });
  await check("work larger than WebKit allows is still kept", async () => {
    await app.run((key) => { localStorage.setItem(`techprep-os:big`, "x".repeat(6_000_000)); if (localStorage.getItem("techprep-os:big").length !== 6_000_000) throw new Error("not readable"); return key; }, KEY);
    await app.quit();
    app = await open(saved);
    same(await app.run(() => localStorage.getItem("techprep-os:big")?.length), 6_000_000, "size after a relaunch");
    same(await minutes(app), 120, "minutes");
  });
  await app.quit();
};

/* ---------- The Mac around the pages ---------- */

parts.shell = async ({ check, saved }) => {
  let app = await open(saved);
  const window = async () => (await app.state()).windows[0];
  await check("the Go menu opens every section", async () => {
    for (const [title, target] of [["Roadmap", "/roadmap"], ["Topics", "/topics"], ["Animated Lessons", "/watch"], ["Learning Studio", "/labs"], ["Glossary", "/glossary"], ["Practice", "/practice"], ["Mock Interviews", "/interviews"], ["Projects", "/projects"], ["Analytics", "/analytics"], ["Settings…", "/settings"], ["Today", "/dashboard"]]) {
      await app.menu(title);
      await app.until(`location.pathname === ${JSON.stringify(target)} && document.readyState === 'complete' && ${READY}`);
    }
    await sleep(100);
    same((await window()).title, "Today · TechPrep OS", "window title");
  });
  await check("Back and Forward move through pages", async () => {
    await app.menu("Back");
    await app.until("location.pathname === '/settings'");
    await app.menu("Forward");
    await app.until("location.pathname === '/dashboard'");
  });
  await check("Search opens the palette and finds a topic", async () => {
    await app.until(READY);
    await app.menu("Search…");
    await app.run(async () => {
      const input = await wait(() => document.querySelector("[role=combobox]"), "the palette");
      fill(input, "sliding window");
      await wait(() => document.querySelector("[role=option]")?.textContent.includes("Two pointers and sliding windows"), "the topic");
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await wait(() => location.pathname === "/learn/dsa/sliding-window", "the lesson");
    });
  });
  await check("Find jumps to matches and says when there are none", async () => {
    await app.go("/glossary");
    await findOnPage(app, "gradient");
  });
  await check("zoom changes, resets and is remembered", async () => {
    await app.menu("Zoom In");
    await app.menu("Zoom In");
    same((await window()).zoom, 1.25, "zoom");
    await app.quit();
    app = await open(saved);
    same((await window()).zoom, 1.25, "zoom after a relaunch");
    await app.menu("Actual Size");
    same((await window()).zoom, 1, "zoom");
    same(await app.menu("Actual Size"), "disabled", "Actual Size at 100%");
  });
  await check("dark and light themes color the window", async () => {
    await app.go("/settings");
    for (const [theme, dark] of [["Dark", true], ["Light", false], ["Dark", true]]) {
      await app.run((theme) => click("button", theme), theme);
      await sleep(400);
      same((await window()).dark, dark, "dark window");
    }
  });
  await check("a window opens in the page's colors, without a white flash", async () => {
    const color = await app.js("return getComputedStyle(document.body).backgroundColor");
    await app.quit();
    app = await open(saved);
    same(`rgb(${(await app.state()).firstColor.join(", ")})`, color, "color before the page paints");
    same((await window()).dark, true, "dark window");
    await app.go("/settings");
    await app.run(() => click("button", "Light"));
  });
  await check("a page opened while the window was covered shows once it is not", async () => {
    await app.send("cover", { yes: true });
    await app.until("document.hidden");
    await app.menu("Topics");
    await app.until("location.pathname === '/topics' && document.readyState === 'complete'");
    await app.send("cover", { yes: false });
    await app.until("!document.hidden");
    await app.run(() => wait(() => all("main a[href^='/learn/']")[0]?.checkVisibility({ opacityProperty: true, contentVisibilityAuto: true }) && document.getAnimations().length === 0, "the topics"));
  });
  await check("outside links go to your browser, once", async () => {
    await app.go("/projects");
    const link = await app.run(async () => {
      const link = await wait(() => all("a[href^='http']")[0], "an outside link");
      link.click();
      return link.href;
    });
    await sleep(300);
    const state = await app.state();
    same(state.links.join(), link, "opened links");
    truthy(state.windows[0].url.startsWith("techprep://app/projects"), `the page left for ${state.windows[0].url}`);
  });
  await check("pages cannot reach the internet or leave the app", async () => {
    const result = await app.run(async () => ({
      fetch: await fetch("https://example.com/").then(() => "reached", () => "blocked"),
      image: await new Promise((resolve) => { const image = new Image(); image.onload = () => resolve("reached"); image.onerror = () => resolve("blocked"); image.src = "https://example.com/favicon.ico"; }),
      beacon: (() => { try { return navigator.sendBeacon("https://example.com/", "x"); } catch { return false; } })(),
      worker: await new Promise((resolve) => {
        const worker = new Worker(URL.createObjectURL(new Blob(["fetch('https://example.com/').then(() => postMessage('reached'), () => postMessage('blocked'))"])));
        worker.onmessage = (event) => resolve(event.data);
        worker.onerror = () => resolve("blocked");
      }),
    }));
    same(`${result.fetch} ${result.image} ${result.worker}`, "blocked blocked blocked", "requests");
    await app.js("location.href = 'https://example.com/';");
    await sleep(500);
    truthy((await window()).url.startsWith("techprep://app/"), "the page left the app");
    same((await app.state()).links.length, 1, "links opened without a click");
  });
  await check("the narrowest window has no sideways scrolling", async () => {
    await app.resize(480, 700);
    for (const page of ["/dashboard", "/practice", "/learn/dsa/sliding-window", "/watch/sliding-window", "/settings"]) {
      await app.go(page);
      same(await app.run(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `${page} overflow`);
    }
  });
  await check("closing the last window keeps the app, and it opens again", async () => {
    await app.send("close");
    for (let tries = 0; (await app.state()).windows.length; tries++) { truthy(tries < 50, "the window did not close"); await sleep(50); }
    await app.menu("Glossary");
    for (let tries = 0; !(await app.state()).windows.length; tries++) { truthy(tries < 50, "no window"); await sleep(50); }
    await app.until("location.pathname === '/glossary'");
  });
  await check("quitting ends the app", async () => same(await app.quit(), 0, "exit code"));
};

const suite = { name: NAME, parts };
export default suite;
