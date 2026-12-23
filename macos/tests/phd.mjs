/** What PhD Workspace must do as a Mac app. Web pages come from a stand-in, so no university is contacted. */
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { keepsFacts, polishDraft } from "../phd/writing.mjs";
import { findOnPage, launch, onDisk, readData, same, sleep, standInWeb, truthy } from "./driver.mjs";

/* global wait, one, all, click, fill, field, expect */
const NAME = "PhD Workspace";
const KEY = "phd-workspace.state.v1";
const LIVE = "data/live/live.json";
const repo = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const open = (saved, options) => launch(NAME, saved, { ready: "document.querySelector('.app-shell') && document.fonts.status === 'loaded'", ...options });
const problems = async (app) => same(JSON.stringify(await app.run(() => window.__problems)), "[]", "problems");
/** Opens a section from the sidebar and waits for its heading. */
const section = (app, hash) => app.run(async (hash) => {
  const link = await one(`.sidebar nav a[href="${hash}"]`);
  link.click();
  await wait(() => link.classList.contains("current") && document.querySelector("#main h1"), hash);
}, hash);
const target = (app, id) => app.run(async (id) => {
  fill(document.querySelector("#active-target"), id);
  await wait(() => document.querySelector("#active-target").value === id, `target ${id}`);
}, id);
const api = (app, method, address, body) => app.run(async (method, address, body) => {
  const response = await fetch(address, { method, ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) });
  return { status: response.status, value: await response.json() };
}, method, address, body ?? null);
const run = (command, ...args) => promisify(execFile)(command, args).then(({ stdout }) => stdout);

const parts = {};

/* ---------- Tracker ---------- */

parts.tracker = async ({ check, saved }) => {
  const app = await open(saved);
  await check("every section opens without errors", async () => {
    for (const hash of ["#cv", "#studio", "#library", "#sources", "#tracker"]) {
      await section(app, hash);
      await sleep(150);
    }
    await problems(app);
  });
  await check("search, filters, sorting and pages narrow the list", () => app.run(async () => {
    const results = () => Number(/^\d+/.exec(document.querySelector(".list-meta span").textContent)[0]);
    const everyone = results();
    fill(await one("[aria-label='Search matches']"), "survey");
    await wait(() => results() < everyone, "fewer results");
    const survey = results();
    fill(document.querySelector("[aria-label='Department family']"), "Biostatistics");
    await wait(() => results() < survey, "fewer results by department");
    fill(document.querySelector("[aria-label='Department family']"), "all");
    fill(document.querySelector("[aria-label='Search matches']"), "");
    fill(document.querySelector("[aria-label='Recruiting status']"), "confirmed");
    await wait(() => results() < everyone && results() > 0, "confirmed openings");
    fill(document.querySelector("[aria-label='Recruiting status']"), "any");
    const first = await one(".result-title button");
    const name = first.textContent;
    fill(document.querySelector("[aria-label='Sort matches']"), "deadline");
    await wait(() => document.querySelector(".result-title button").textContent !== name, "a new order");
    await click(".pagination button", "Next");
    await one(".pagination span", "Page 2 of");
  }));
  await check("a target is saved with its stage and note", async () => {
    await app.run(async () => {
      fill(document.querySelector("[aria-label='Search matches']"), "Jae-Kwang Kim");
      await click(".result-title button", "Jae-Kwang Kim");
      await click("#target-details button", "Save to shortlist");
      fill(await field("Stage", document.querySelector("#target-details")), "Email drafted");
      fill(await field("Next action or note"), "Read the fractional imputation paper first.");
      await click(".view-tabs button", "Shortlist");
      await wait(() => all(".result-card").length === 1, "one saved result");
    });
    await onDisk(app, saved, KEY, (state) => Object.values(state.saved).some(({ stage, note }) => stage === "Email drafted" && note === "Read the fractional imputation paper first."));
  });
  await check("a professor of your own can be added and removed", () => app.run(async () => {
    await click(".heading-actions button", "Add target");
    const form = await one("form.add-target");
    form.querySelector("[name=name]").value = "Ada Example";
    form.querySelector("[name=research]").value = "Works on measurement error in web surveys and on tests of language models as raters.";
    form.requestSubmit();
    const card = await one(".result-card", "Ada Example");
    expect(card.textContent.includes("Your target"), "not marked as yours");
    await click("#target-details button", "Remove");
    await wait(() => !all(".result-card", "Ada Example").length, "removal");
  }));
  await check("openings quote their source, and leads can be added or dismissed", () => app.run(async () => {
    await click(".view-tabs button", "Openings");
    const card = await one(".opening-card");
    expect(card.querySelector("blockquote")?.textContent.length > 20, "no quote on the first opening");
    await click(".view-tabs button", "New leads");
    const count = all(".leads-panel .result-card").length;
    await click(".leads-panel button", "Dismiss");
    await wait(() => all(".leads-panel .result-card").length === count - 1, "one lead fewer");
    await click(".leads-panel button", "Add to tracker");
    const form = await one("form.add-target");
    expect(form.querySelector("[name=name]").value && form.querySelector("[name=url]").value.startsWith("https://"), "the lead was not filled in");
    await click("form.add-target button", "Cancel");
  }));
  await check("the ranking lists 50 universities and opens one", () => app.run(async () => {
    await click(".view-tabs button", "Top 50 universities");
    await wait(() => all(".school-row").length === 50, "50 universities");
    await click(".school-row", "Stanford");
    await wait(() => all(".result-card").length && all(".result-card").every((card) => card.textContent.includes("Stanford")), "only Stanford");
  }));
  await check("work is explained for a chosen professor", () => app.run(async () => {
    await click(".view-tabs button", "Explain my work");
    const panel = await one(".explain-panel");
    expect(panel.textContent.length > 600, "nothing is explained");
  }));
  await check("a later intake changes what is verified", () => app.run(async () => {
    await click(".view-tabs button", "Faculty & programs");
    const stat = () => all(".stat", "Confirmed recruiting")[0].querySelector("strong").textContent;
    const now = stat();
    fill(document.querySelector("[aria-label='Admission cycle']"), "Fall 2028");
    await wait(() => stat() !== now, "other numbers for Fall 2028");
    fill(document.querySelector("[aria-label='Admission cycle']"), "Fall 2027");
  }));
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

/* ---------- CV Builder ---------- */

parts.cv = async ({ check, saved, folder }) => {
  const app = await open(saved);
  await section(app, "#cv");
  const pages = () => app.run(async () => Number(/\/ (\d+)/.exec((await one(".cv-page-nav span")).textContent)[1]));
  const paper = () => app.run(() => document.querySelector(".cv-canvas svg").textContent);
  const save = async (format) => {
    const before = new Set(await readdir(folder));
    await app.choose(`${folder}/`);
    await app.run(async (format) => {
      fill(document.querySelector("[aria-label='Export format']"), format);
      await click(".cv-export button", "Download");
    }, format);
    for (let tries = 0; tries < 100; tries++) {
      const name = (await readdir(folder)).find((item) => !before.has(item) && item.endsWith(`.${format}`));
      if (name && (await stat(path.join(folder, name))).size) return path.join(folder, name);
      await sleep(50);
    }
    throw new Error(`no .${format} file was saved`);
  };

  await check("the preview turns pages and zooms", () => app.run(async () => {
    const first = document.querySelector(".cv-canvas svg").textContent;
    await click("[aria-label='Next CV page']");
    await wait(() => document.querySelector(".cv-canvas svg").textContent !== first, "page 2");
    await click("[aria-label='Previous CV page']");
    await click("[aria-label='Zoom in']");
    await wait(() => document.querySelector(".cv-canvas svg").style.width === "125%", "125 %");
  }));
  await check("an entry can be left out and put back", async () => {
    const box = (on) => app.run(async (on) => {
      const input = await one("input[aria-label^='Include Birla Institute']");
      if (input.checked !== on) input.click();
      await wait(() => document.querySelector(".cv-canvas svg").textContent.includes("Birla Institute") === on, `Birla ${on}`);
    }, on);
    await box(false);
    await box(true);
  });
  await check("text can be edited in place and reaches the save file", async () => {
    await app.run(async () => {
      await click(".cv-workspace button, #main button", "Edit CV");
      await click("#main button", "Heading and interests");
      const contact = await wait(() => [...document.querySelectorAll("#main input, #main textarea")].find((item) => /email|contact/i.test(item.labels?.[0]?.textContent ?? item.ariaLabel ?? "")), "the contact field");
      fill(contact, "someone@example.org");
      await wait(() => document.querySelector(".cv-canvas svg").textContent.includes("someone@example.org"), "the new contact line");
    });
    await onDisk(app, saved, KEY, (state) => JSON.stringify(state).includes("someone@example.org"));
  });
  await check("it exports as PDF with the previewed pages", async () => {
    const file = await save("pdf");
    const data = await readFile(file, "latin1");
    truthy(data.startsWith("%PDF-"), "not a PDF");
    same((data.match(/\/Type\s*\/Page\b/g) ?? []).length, await pages(), "pages in the PDF");
    const text = await run("swift", path.join(repo, "macos/tests/tools/pdf-text.swift"), file);
    truthy(text.includes("Birla Institute of Technology") && text.includes("someone@example.org"), "the PDF lacks text from the preview");
    return path.basename(file);
  });
  await check("it exports as Word, LaTeX and plain text", async () => {
    const word = await save("docx");
    await run("unzip", "-tq", word);
    truthy((await run("textutil", "-convert", "txt", "-stdout", word)).includes("Birla Institute of Technology"), "the Word file lacks the entries");
    truthy((await readFile(await save("tex"), "utf8")).includes("\\documentclass"), "not a LaTeX file");
    truthy((await readFile(await save("txt"), "utf8")).includes("Birla Institute of Technology"), "the text file lacks the entries");
  });
  await check("it is tailored for one professor", async () => {
    const master = await paper();
    await app.run(async () => {
      fill(await one("#main select[aria-label='CV for'], #main select"), "rajesh-ranganath");
      await one("#main h1", "Rajesh Ranganath");
      expect(all("#main button", "Tailor").length, "no tailoring tab");
    });
    truthy((await paper()) !== master, "the tailored CV equals the master CV");
    truthy((await app.state()).windows[0].url.includes("for=rajesh-ranganath"), "the address does not name the professor");
  });
  await check("the review lists what still needs a look", () => app.run(async () => {
    await click("#main button", "checks to review");
    await one("#main h3", "Guideline checks");
  }));
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

/* ---------- Application Studio ---------- */

parts.studio = async ({ check, saved, folder }) => {
  const app = await open(saved);
  await section(app, "#studio");
  await target(app, "rajesh-ranganath");
  const step = (name) => app.run((name) => click(".step-tabs button", name), name);

  await check("reading notes are kept", async () => {
    await step("Read & Think");
    await app.run(async () => {
      fill(await field("The problem."), "Explanations of model output are rarely checked for what the model used.");
      fill(await field("Writing sample"), "I wrote this without help. It is about surveys, and it is short.");
    });
    await onDisk(app, saved, KEY, (state) => JSON.stringify(state.coach ?? "").includes("rarely checked"));
  });
  await check("the reading timer keeps time while the page is slowed down", async () => {
    await app.run(async () => {
      await click(".paper-reader button", "Start reading timer");
      const end = performance.now() + 4500;
      while (performance.now() < end); // Ticks come late, as they do while the paper covers the window.
      await click(".paper-reader button", "Pause reading timer");
    });
    await onDisk(app, saved, KEY, (state) => Number(JSON.stringify(state.coach).match(/"seconds":(\d+)/)?.[1]) >= 4);
  });
  await check("an email is written by parts, then as one document", async () => {
    await step("Write");
    await app.run(async () => {
      await click(".doc-tabs button", "Faculty outreach email");
      const boxes = await wait(() => { const found = all(".editor textarea"); return found.length > 3 && found; }, "the parts");
      fill(boxes[0], "Question about Code as Explanations");
      fill(boxes[1], "In section 4 you show that programs can be run to check an explanation, which I had not seen before.");
      await click(".editor button", "Put the parts together");
      const draft = await wait(() => all(".draft-label textarea")[0], "the document");
      expect(draft.value.includes("Question about Code as Explanations"), "the parts are not in the document");
      fill(draft, `${draft.value}\n\nI would like to ask one question.`);
      await one(".draft-badge", "Edited draft");
    });
    await onDisk(app, saved, KEY, (state) => state.drafts["rajesh-ranganath--outreach"]?.text?.endsWith("I would like to ask one question."));
  });
  await check("the writing checks react to the text", () => app.run(async () => {
    await one(".studio-controls h3, .studio-controls h2", "Slop-O-Meter");
    expect(document.querySelector(".studio-controls").textContent.length > 200, "no checks are shown");
  }));
  await check("a draft downloads as text", async () => {
    await app.choose(`${folder}/`);
    await app.run(async () => {
      const locked = all(".gate-note button", "Export anyway")[0];
      if (locked) locked.click();
      await click(".editor-tools button", "Download");
      await one(".notice", "Text draft downloaded.");
    });
    for (let tries = 0; ; tries++) {
      const [name] = (await readdir(folder)).filter((item) => item.endsWith(".txt"));
      if (name) {
        truthy((await readFile(path.join(folder, name), "utf8")).includes("I would like to ask one question."), "the file lacks the draft");
        return name;
      }
      truthy(tries < 100, "no file was saved");
      await sleep(50);
    }
  });
  await check("a draft prints as a clean page", async () => {
    const file = path.join(folder, "draft.pdf");
    await app.pdf(file);
    for (let tries = 0; tries < 100 && !(await stat(file).catch(() => null))?.size; tries++) await sleep(50);
    await sleep(200);
    const text = await run("swift", path.join(repo, "macos/tests/tools/pdf-text.swift"), file);
    truthy(text.includes("I would like to ask one question."), "the page lacks the draft");
    truthy(!text.includes("Slop-O-Meter") && !text.includes("Live Monitoring"), "the page shows the app around the draft");
  });
  await check("earlier versions can be restored", () => app.run(async () => {
    await click("#main .page-heading button", "Tailor CV");
    await click(".doc-tabs button", "Academic CV");
    await click(".studio-controls button", "Re-tailor this document");
    const draft = await wait(() => all(".draft-label textarea")[0], "the CV draft");
    fill(draft, "A version worth keeping.");
    await click(".studio-controls button", "Re-tailor this document");
    await wait(() => draft.value !== "A version worth keeping.", "a new draft");
    await click(".editor-tools button", "Versions");
    await click(".history-box button", "Edited draft");
    await click(".version-preview button", "Restore version");
    await wait(() => document.querySelector(".draft-label textarea").value === "A version worth keeping.", "the earlier text");
  }));
  await check("the application plan follows a saved target", async () => {
    await step("Send & Follow-up");
    await app.run(async () => {
      await click("#main button", "Save to shortlist");
      await wait(() => !all("#main button", "Save to shortlist").length, "the plan");
    });
    await onDisk(app, saved, KEY, (state) => state.saved["rajesh-ranganath"]);
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

/** The model on this Mac takes its time, so it has a part of its own. */
parts.writing = async ({ check, saved }) => {
  await check("an edit that changes a fact is not used", async () => {
    const before = "At the University of Michigan I helped link 3 surveys for 1,200 people, which could show who was missed.";
    same(keepsFacts(before, before.replace("which could show", "and this could show")), true, "other words");
    for (const [from, to] of [["1,200", "12,000"], ["Michigan", "Maryland"], ["helped link", "linked"], ["could show", "showed"], ["who was", "whom the Census Bureau"], ["I helped", "my team helped"]]) {
      same(keepsFacts(before, before.replace(from, to)), false, `${from} → ${to}`);
    }
    const asked = [];
    const draft = `Dear Professor Okafor,\n\nFit. ${before} It was reviewed by Dr. Lena Brandt before the workshop in May. [Name one course you would take and say why it matters to you.]\n\nBest regards,`;
    const polish = (from, to, wordLimit) => polishDraft({ draft, tone: "Direct", wordLimit }, async (prompt) => {
      const sentence = prompt.split("\n\n")[1];
      asked.push(sentence);
      return sentence.replace(from, to);
    });
    same(await polish("1,200", "1,300"), "", "a draft with a wrong edit");
    same(asked.join("|"), `Fit. ${before}|It was reviewed by Dr. Lena Brandt before the workshop in May.`, "the sentences sent to the model");
    same(await polish("which could", "and this could"), draft.replace("which could", "and this could"), "a draft with a good edit");
    same(await polish("which could", "and this could", 20), "", "an edit over the word limit");
  });
  const app = await open(saved);
  await section(app, "#studio");
  await target(app, "rajesh-ranganath");
  await check("Draft Mode writes a draft, and Apple's model on this Mac edits it", async () => {
    truthy((await api(app, "GET", "/api/updates")).value.aiConfigured, "the on-device model is not available on this Mac");
    await app.run(async () => {
      await click(".step-tabs button", "Write");
      await click(".doc-tabs button", "Statement of purpose");
      for (const label of ["No AI policy was found", "Draft Mode for this target"]) {
        const box = await wait(() => [...document.querySelectorAll("#main label")].find((item) => item.textContent.includes(label))?.querySelector("input"), label);
        if (!box.checked) box.click();
      }
      await click(".studio-controls button", "Generate a draft to rewrite");
      await wait(() => all(".draft-label textarea")[0]?.value.length > 1000, "a generated draft");
    });
    const started = Date.now();
    await app.run(async () => {
      await click(".studio-controls button", "AI-assisted draft");
      await wait(() => all(".notice", "AI-assisted draft generated").length || all(".notice", "unavailable").length, "an answer", 120_000);
      await one(".notice", "AI-assisted draft generated");
    });
    const { drafts } = await onDisk(app, saved, KEY, (state) => state.drafts["rajesh-ranganath--sop"].state === "AI-assisted draft to rewrite");
    const draft = drafts["rajesh-ranganath--sop"];
    truthy(draft.text.length > 1000 && draft.text.includes("[APPLICANT TO REWRITE:"), "the draft is not marked for rewriting");
    return `${Math.round((Date.now() - started) / 1000)} s`;
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

/* ---------- Evidence Library and private files ---------- */

parts.library = async ({ check, saved, folder }) => {
  await mkdir(path.join(saved.data, "private"), { recursive: true });
  await writeFile(path.join(saved.data, "private/slack-evidence.json"), JSON.stringify([
    { title: "A private lab project", summary: "Kept on this Mac only.", kind: "Experience", themeIds: [], tier: "A" }]));
  await writeFile(path.join(saved.data, "private/cv-reference.json"), "{ damaged");
  const app = await open(saved);
  await section(app, "#library");

  await check("private evidence is read from the data folder and used only when allowed", async () => {
    await app.run(async () => {
      await one(".library-items", "A private lab project");
      const box = [...document.querySelectorAll("label")].find((item) => item.textContent.includes("Use lab evidence")).querySelector("input");
      expect(!box.checked, "private evidence is on without being asked for");
      box.click();
      await wait(() => box.checked, "the switch");
    });
    await onDisk(app, saved, KEY, (state) => state.prefs.usePrivateEvidence === true);
  });
  await check("an item can be added and removed", async () => {
    await app.run(async () => {
      await click("#main button", "Add evidence");
      const form = await one("form.library-form");
      form.querySelector("[name=title]").value = "Poster on interviewer effects";
      form.querySelector("[name=summary]").value = "Presented a multilevel model of interviewer effects.";
      form.requestSubmit();
      await one(".notice", "Evidence added to this Mac.");
      await click("button[aria-label='Remove Poster on interviewer effects']");
      await click("#main button", "Confirm removal");
      await wait(() => !document.querySelector("#main").textContent.includes("Poster on interviewer effects"), "removal");
    });
  });
  await check("a JSON file can be imported after review", async () => {
    const file = path.join(folder, "evidence.json");
    await writeFile(file, JSON.stringify([{ title: "Imported talk", summary: "A talk about response quality.", kind: "Research" }]));
    await app.choose(file);
    await app.run(async () => {
      await click("#main button", "Import evidence");
      await click("#main button", "Import reviewed items");
      await one(".notice", "Reviewed evidence imported into this Mac.");
    });
    await onDisk(app, saved, KEY, (state) => state.localEvidence.map((item) => item.title).join() === "Imported talk");
  });
  await check("a file that is not evidence is refused", async () => {
    const file = path.join(folder, "other.json");
    await writeFile(file, JSON.stringify({ hello: 1 }));
    await app.choose(file);
    await app.run(async () => {
      await click("#main button", "Import evidence");
      await one(".notice", "Choose a JSON array");
    });
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

/* ---------- Refresh ---------- */

const PAGE = (name, text) => `<html><head><title>${name}</title></head><body><main><h1>${name}</h1><p>${text}</p><p>Contact and publications are below.</p></main></body></html>`;
const OPENING = "I am recruiting PhD students for Fall 2027.";

parts.refresh = async ({ check, saved }) => {
  const slow = Promise.withResolvers();
  const pages = {
    "open.example.edu/": PAGE("Olive Open", OPENING),
    "moved.example.edu/": { status: 302, location: "https://people.moved.example.edu/new" },
    "people.moved.example.edu/new": PAGE("Mona Moved", OPENING),
    "away.example.edu/": { status: 302, location: "https://elsewhere.example.com/" },
    "private.example.edu/robots.txt": { type: "text/plain", body: "User-agent: *\nDisallow: /" },
    "private.example.edu/": PAGE("Petra Private", OPENING),
    "paper.example.edu/": { type: "application/pdf", body: "%PDF-1.4" },
    "broken.example.edu/": { status: 500, body: "Oops" },
    "large.example.edu/": PAGE("Lara Large", `${OPENING}</p><p>${"More text about research. ".repeat(500_000)}`),
    "ümlaut.example.edu/": PAGE("Ülkü Ümlaut", OPENING),
  };
  const web = await standInWeb(async (url) => (url.startsWith("slow.example.edu/") ? slow.promise : pages[url]));
  const app = await open(saved, { env: web.env });
  const finished = async (limit = 60) => {
    for (let tries = 0; tries < limit * 5; tries++) {
      const { value } = await api(app, "GET", "/api/refresh");
      if (!value.running) return value.job;
      await sleep(200);
    }
    throw new Error("the refresh did not end");
  };

  await check("each kind of page is read or explained", async () => {
    const people = ["open", "moved", "away", "private", "paper", "broken", "large", "slow", "xn--mlaut-jva"];
    const names = { open: "Olive Open", moved: "Mona Moved", private: "Petra Private", large: "Lara Large" };
    const started = await api(app, "POST", "/api/refresh", {
      mode: "standard", scope: "targets", ids: [], cycle: "Fall 2027", works: false,
      custom: people.map((name) => ({ id: `custom-${name}`, name: names[name] ?? `Person ${name}`, url: `https://${name}.example.edu/` })),
    });
    same(started.status, 202, "status");
    same((await api(app, "POST", "/api/refresh", {})).status, 409, "a second refresh meanwhile");
    const job = await finished();
    same(job.state, "done", `state (${job.error})`);
    const { pi } = await readData(saved, "private/live-custom.json");
    const outcome = Object.fromEntries(people.map((name) => {
      const record = pi[`custom-${name}`];
      const source = record?.sources?.[0] ?? record?.pages?.[0];
      return [name, source?.status === "read" ? "read" : source?.message ?? JSON.stringify(record)];
    }));
    same(outcome.open, "read", "an ordinary page");
    same(outcome.moved, "read", "a page that moved within its site");
    same(outcome.large, "read", "a very large page");
    truthy(/different organization/.test(outcome.away), `a redirect elsewhere: ${outcome.away}`);
    truthy(/robots\.txt/.test(outcome.private), `robots.txt: ${outcome.private}`);
    truthy(/readable text/.test(outcome.paper), `a PDF: ${outcome.paper}`);
    truthy(/HTTP 500/.test(outcome.broken), `an error page: ${outcome.broken}`);
    truthy(/could not be read/.test(outcome.slow), `a page that never answers: ${outcome.slow}`);
    truthy(pi["custom-open"].recruiting.statements.some((item) => item.text.includes("Fall 2027")), "the opening was not found");
    return `${Math.round((Date.parse(job.finishedAt) - Date.parse(job.startedAt)) / 1000)} s`;
  });
  await check("requests say who they are and carry no cookies", async () => {
    truthy(web.requests.length > 12, `only ${web.requests.length} requests`);
    truthy(web.requests.every(({ headers }) => headers["user-agent"].startsWith("PhDWorkspaceSourceMonitor/") && !headers.cookie), "a request with a cookie or another name");
    truthy(!web.requests.some(({ url }) => url === "private.example.edu/"), "a page closed by robots.txt was read");
  });
  await check("a professor of your own is read again from their panel", async () => {
    await app.run(async () => {
      await click(".heading-actions button", "Add target");
      const form = await one("form.add-target");
      form.querySelector("[name=name]").value = "Olive Open";
      form.querySelector("[name=url]").value = "https://open.example.edu/";
      form.querySelector("[name=research]").value = "Works on measurement error in web surveys and on tests of language models as raters.";
      form.requestSubmit();
      await click("#target-details button", "Re-read Olive");
      await one(".refresh-progress", "Refresh finished");
      await one("#target-details blockquote", "I am recruiting PhD students for Fall 2027.");
    });
    truthy((await stat(path.join(saved.data, "private/live-custom.json"))).mode % 0o100 === 0, "others can read the private file");
  });
  await check("results are still there after a relaunch", async () => {
    same(await app.quit(), 0, "exit code");
    const again = await open(saved, { env: web.env });
    await again.run(() => one("#target-details blockquote", "I am recruiting PhD students for Fall 2027."));
    same(await again.quit(), 0, "exit code");
  });
  slow.resolve(null);
  web.close();
};

parts["long refresh"] = async ({ check, saved }) => {
  const web = await standInWeb(async (url) => {
    await sleep(100);
    if (url.endsWith("/robots.txt")) return { status: 404 };
    if (url.startsWith("api.openalex.org/")) return { type: "application/json", body: '{"results":[]}' };
    return PAGE(url, `${OPENING} The GRE is optional.`);
  });
  let app = await open(saved, { env: web.env });
  const choose = (depth) => app.run(async (depth) => {
    await click(".refresh-btn");
    const menu = await one(".refresh-menu");
    all("label", depth, menu)[0].querySelector("input").click();
    await click(".refresh-menu button", `Start ${depth.toLowerCase()} refresh`);
    await one(".refresh-progress.running");
  }, depth);
  const job = async () => (await api(app, "GET", "/api/refresh")).value;

  await check("a quick refresh shows its progress and result", async () => {
    await choose("Quick");
    await app.run(async () => {
      await one(".refresh-progress", "Refresh finished");
      expect(/[1-9]\d* pages read/.test(document.querySelector(".refresh-summary").textContent), "no pages were read");
      await click(".refresh-summary button", "View openings");
      await one(".opening-card");
      await one(".source-indicator", `Pages read ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`);
    });
    const live = await readData(saved, LIVE);
    truthy(live.run.mode === "quick" && Object.keys(live.pi).length > 100, "earlier findings were lost");
  });
  await check("a refresh continues while the window is closed", async () => {
    await choose("Standard");
    await app.send("close");
    for (let tries = 0; (await app.state()).windows.length; tries++) {
      truthy(tries < 100, "the window stayed open");
      await sleep(30);
    }
    const before = web.requests.length;
    await sleep(2500);
    truthy(web.requests.length > before + 10, `only ${web.requests.length - before} pages in 2.5 s`);
    await app.menu("Open Window");
    await app.until("document.querySelector('.refresh-progress.running')");
  });
  await check("quitting asks first while it runs", async () => {
    await app.agree(false);
    await app.menu(`Quit ${NAME}`);
    await sleep(300);
    truthy((await app.state()).alerts.some((text) => text.includes("still reading university pages")), "no question");
    truthy((await job()).running, "the refresh stopped");
  });
  await check("Cancel stops it and keeps what was read", async () => {
    await app.run(async () => {
      await click(".refresh-progress button", "Cancel");
      await one(".refresh-progress", "Refresh cancelled");
    });
    const live = await readData(saved, LIVE);
    truthy(live.run.cancelled && Object.keys(live.pi).length > 100, "earlier findings were lost");
  });
  await check("a crash of the background page ends the refresh and nothing else", async () => {
    const before = await readFile(path.join(saved.data, LIVE), "utf8");
    await choose("Standard");
    await app.send("crash", { window: -1 });
    await app.run(() => wait(() => !document.querySelector(".refresh-progress.running"), "the progress to end"));
    same((await job()).running, false, "running");
    same(await readFile(path.join(saved.data, LIVE), "utf8") === before, true, "results unchanged");
  });
  await check("quitting anyway leaves the earlier results alone", async () => {
    const before = await readFile(path.join(saved.data, LIVE), "utf8");
    await choose("Standard");
    await sleep(500);
    await app.agree(true);
    same(await app.quit(), 0, "exit code");
    same(await readFile(path.join(saved.data, LIVE), "utf8") === before, true, "results unchanged");
    app = await open(saved, { env: web.env });
    same((await job()).running, false, "running after a relaunch");
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
  web.close();
};

/* ---------- Live Monitoring ---------- */

parts.monitoring = async ({ check, saved }) => {
  const slow = (host) => host.startsWith("www.");
  let now = 0;
  let most = 0;
  const web = await standInWeb(async (url) => {
    most = Math.max(most, now += 1);
    await sleep(40);
    now -= 1;
    if (url.endsWith("/robots.txt")) return slow(url) ? { type: "text/plain", body: "User-agent: *\nCrawl-delay: 2" } : undefined;
    return PAGE(url, `${OPENING} The GRE is optional.`);
  });
  let app = await open(saved, { env: web.env });
  await section(app, "#sources");
  await check("nothing is requested until you ask", async () => {
    await sleep(1500);
    same(web.requests.length, 0, "requests");
  });
  await check("sources are checked, followed and stopped", async () => {
    await app.run(async () => {
      await click("#main button", "Check sources now");
      const line = await one(".monitor-line", "Reading official pages");
      await wait(() => Number(/(\d+) of/.exec(line.textContent)[1]) > 100, "progress past the sites that ask for pauses", 10_000);
      await click("#main button", "Stop checking");
      await one("#main button", "Check sources now");
      expect(!all("#main .notice", "error").length, "stopping is shown as an error");
      expect(Number(all(".monitor-line", "Records checked")[0].querySelector("strong").textContent) > 100, "no records");
    });
    const { values } = await readData(saved, "data/live/monitor.json");
    truthy(Object.keys(values["source-monitor-v1"].sources).length > 100, "the results are not on disk");
    await sleep(200);
    const before = web.requests.length;
    await sleep(2500);
    same(web.requests.length, before, "requests after stopping");
  });
  await check("stopping leaves no half-checked sources", async () => {
    const { values } = await readData(saved, "data/live/monitor.json");
    const messages = Object.values(values["source-monitor-v1"].sources).map((item) => item.message);
    same(messages.filter((text) => text.startsWith("Could not read")).join(), "", "sources marked as unreadable");
  });
  await check("quitting asks first, also when a refresh has ended meanwhile", async () => {
    await app.run(() => click("#main button", "Check sources now"));
    await api(app, "POST", "/api/refresh", {
      mode: "quick", scope: "targets", ids: [], cycle: "Fall 2027", works: false, custom: [{ id: "custom-open", name: "Olive Open", url: "https://open.example.edu/" }],
    });
    for (let tries = 0; (await api(app, "GET", "/api/refresh")).value.running; tries++) {
      truthy(tries < 100, "the refresh did not end");
      await sleep(50);
    }
    await app.agree(false);
    await app.menu(`Quit ${NAME}`);
    await sleep(300);
    truthy((await app.state()).alerts.at(-1)?.includes("Sources are still being checked"), "no question");
    truthy((await api(app, "GET", "/api/updates")).value.check.running, "the check stopped");
  });
  await check("all sources are read in one go", async () => {
    await app.until("!document.querySelector('.monitor-line[role=status]')", { timeout: 40_000 });
    const { check: { done, total }, checks } = (await api(app, "GET", "/api/updates")).value;
    same(done, total, "sources read");
    same(Object.keys(checks).length, total, "results");
    same(Object.values(checks).filter(({ message }) => message.startsWith("Could not read")).length, 0, "sources marked as unreadable");
    truthy(most > 4 && most <= 8, `${most} requests at the same time`);
    return `${total} sources`;
  });
  await check("no site is read twice in a second, or sooner than it asks for", async () => {
    const visits = Object.groupBy(web.requests.filter(({ url }) => !url.endsWith("/robots.txt")), ({ host }) => host);
    const gaps = Object.entries(visits).flatMap(([host, list]) => list.slice(1).map((item, index) => ({ host, gap: item.at - list[index].at })));
    for (const { host, gap } of gaps) truthy(gap > (slow(host) ? 1900 : 900), `${host} was read again after ${gap} ms`);
    return `${gaps.length} repeat visits`;
  });
  await check("the sites of one university are read in turn", async () => {
    const pages = web.requests.filter(({ url }) => !url.endsWith("/robots.txt"));
    const visits = Object.entries(Object.groupBy(pages, ({ host }) => host.split(".").slice(-2).join(".")));
    for (const [university, list] of visits) {
      list.slice(1).forEach((item, index) => truthy(item.at - list[index].at > 900, `${university} was read again after ${item.at - list[index].at} ms`));
    }
    return `${visits.filter(([, list]) => new Set(list.map(({ host }) => host)).size > 1).length} universities with several sites`;
  });
  await check("the hourly check is off until switched on, and is remembered", async () => {
    const box = () => app.run(async () => (await one("#main .check-field input")).checked);
    same(await box(), false, "hourly at first");
    await app.run(() => click("#main .check-field input"));
    await app.until("document.querySelector('#main .check-field input').checked");
    same(await app.quit(), 0, "exit code");
    app = await open(saved, { env: web.env });
    await section(app, "#sources");
    await app.until("document.querySelector('#main .check-field input').checked");
  });
  await check("results link to the official page in your browser", async () => {
    const address = await app.run(async () => {
      const link = await one("#main .alert-list a.source-link");
      link.click();
      return link.href;
    });
    await sleep(200);
    same((await app.state()).links.at(-1), address, "opened link");
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
  web.close();

  await check("without a connection it says so and changes nothing", async () => {
    app = await open(saved, { env: { SELFTEST_OFFLINE: "1" } });
    await section(app, "#sources");
    const before = JSON.stringify(await readData(saved, "data/live/monitor.json"));
    await app.run(async () => {
      await click("#main button", "Check sources now");
      await one("#main .notice", "not connected to the internet");
      document.querySelector(".sidebar nav a[href='#tracker']").click();
      await click(".refresh-btn");
      await click(".refresh-menu button", "Start");
      await one("#main .notice", "not connected to the internet");
    });
    same(JSON.stringify(await readData(saved, "data/live/monitor.json")), before, "the saved checks");
    same(await app.quit(), 0, "exit code");
  });
};

/* ---------- Window, menus and saved work ---------- */

parts.shell = async ({ check, saved, folder }) => {
  let app = await open(saved);
  await check("the Go menu opens every section", async () => {
    for (const [title, heading] of [["CV Builder", "Master CV"], ["Application Studio", "Application Studio"], ["Evidence Library", "Evidence Library"], ["Live Monitoring", "Source Monitoring"], ["PI & Program Tracker", "PI & Program Tracker"]]) {
      same(await app.menu(title), true, `menu ${title}`);
      await app.until(`[...document.querySelectorAll('#main h1')].some((item) => item.checkVisibility() && item.textContent === ${JSON.stringify(heading)})`);
    }
  });
  await check("a section chosen while the app is still opening is shown", async () => {
    for (const delay of [0, 20, 40, 60, 80, 120, 160, 240]) {
      await app.menu("PI & Program Tracker");
      await app.until("location.hash === '#tracker'");
      await app.menu("Reload Page");
      await sleep(delay);
      await app.menu("CV Builder");
      await sleep(300);
      await app.until("document.readyState === 'complete' && [...document.querySelectorAll('#main h1')].some((item) => item.checkVisibility() && item.textContent === 'Master CV')");
    }
  });
  await check("Find jumps to matches and says when there are none", async () => {
    await app.menu("Evidence Library");
    await app.until("[...document.querySelectorAll('#main h1')].some((item) => item.textContent.includes('Evidence'))");
    await findOnPage(app, "evidence");
  });
  await check("the window has Back and Forward buttons", async () => same((await app.state()).windows[0].toolbar, 1, "toolbar items"));
  await check("Back and Forward move through sections", async () => {
    await app.menu("Live Monitoring");
    await app.menu("PI & Program Tracker");
    await app.until("location.hash === '#tracker'");
    await app.menu("Back");
    await app.until("location.hash === '#sources'");
    await app.menu("Forward");
    await app.until("location.hash === '#tracker'");
  });
  await check("a backup can be made and restored", async () => {
    await app.run(async () => {
      fill(document.querySelector("[aria-label='Search matches']"), "Jae-Kwang Kim");
      await click(".result-title button", "Jae-Kwang Kim");
      await click("#target-details button", "Save to shortlist");
    });
    await onDisk(app, saved, KEY, (state) => Object.keys(state.saved).length === 1);
    const file = path.join(folder, "backup.json");
    await app.choose(file);
    await app.menu("Back Up Data…");
    for (let tries = 0; !(await stat(file).catch(() => null)); tries++) {
      truthy(tries < 60, "no backup file");
      await sleep(50);
    }
    await app.run(() => click("#target-details button", "Remove from shortlist"));
    await onDisk(app, saved, KEY, (state) => !Object.keys(state.saved).length);
    await app.choose(file);
    await app.menu("Restore from Backup…");
    await app.until("document.querySelectorAll('.view-tabs .tab-count').length && [...document.querySelectorAll('.view-tabs button')].some((item) => item.textContent.startsWith('Shortlist') && item.textContent.endsWith('1'))");
  });
  await check("work is there after a relaunch, even without WebKit's own copy", async () => {
    same(await app.quit(), 0, "exit code");
    app = await open({ ...saved, store: crypto.randomUUID() }); // As if WebKit had cleared its own storage.
    same(Object.keys(JSON.parse(await app.run((key) => localStorage.getItem(key), KEY)).saved).length, 1, "saved targets");
  });
  await check("the newest research data is used after an update of the app", async () => {
    const { value: shipped } = await api(app, "GET", "/api/live");
    await mkdir(path.join(saved.data, "data/live"), { recursive: true });
    for (const [mine, expected] of [["2020-01-01T00:00:00.000Z", shipped.generatedAt], ["2099-01-01T00:00:00.000Z", "2099-01-01T00:00:00.000Z"]]) {
      await writeFile(path.join(saved.data, LIVE), JSON.stringify({ generatedAt: mine, pi: {} }));
      same((await api(app, "GET", "/api/live")).value.generatedAt, expected, `with own data from ${mine.slice(0, 4)}`);
    }
  });
  await check("the page cannot reach the internet", async () => {
    const outcome = await app.run(async () => {
      const tries = await Promise.allSettled([fetch("https://example.com/"), fetch("http://127.0.0.1:4178/")]);
      const problems = window.__problems.splice(0).length;
      return `${tries.map((item) => item.status).join()} ${problems > 0}`;
    });
    same(outcome, "rejected,rejected true", "fetches");
  });
  await check("the narrowest window has no sideways scrolling", async () => {
    await app.resize(480, 700);
    for (const hash of ["#tracker", "#cv", "#studio", "#library", "#sources"]) {
      await app.js("location.hash = hash", { hash });
      await sleep(250);
      const extra = await app.js("return document.documentElement.scrollWidth - innerWidth");
      truthy(extra <= 0, `${hash} is ${extra} px too wide`);
    }
  });
  await check("the page reports no errors", () => problems(app));
  same(await app.quit(), 0, "exit code");
};

const suite = { parts };
export default suite;
