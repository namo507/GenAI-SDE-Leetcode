// Command-line entry for the on-demand research scraper (the same code the workspace's Refresh button runs).
//
//   node phd-workspace/scripts/scrape.mjs                 standard refresh of every university
//   node phd-workspace/scripts/scrape.mjs --deep          deep refresh: follows each PI's "join us" links, reads program AI policies
//   node phd-workspace/scripts/scrape.mjs --quick         small sample for local testing
//   node phd-workspace/scripts/scrape.mjs --ids=a,b       only these faculty or program ids
//   node phd-workspace/scripts/scrape.mjs --cycle="Fall 2028"
//   node phd-workspace/scripts/scrape.mjs --no-works      skip OpenAlex
//
// Set OPENALEX_API_KEY to use your own OpenAlex key instead of the shared free daily budget.
import { runScrape } from './scraper.mjs';

const argv = process.argv.slice(2);
const flag = name => argv.includes(name);
const value = name => argv.find(arg => arg.startsWith(`${name}=`))?.slice(name.length + 1).replace(/^"|"$/g, '');
const ids = (value('--ids') ?? '').split(',').map(id => id.trim()).filter(Boolean);
const mode = flag('--deep') ? 'deep' : flag('--quick') ? 'quick' : 'standard';
let lastLine = '';
const { summary, changes } = await runScrape({
  mode, scope: ids.length ? 'targets' : 'all', ids, cycle: value('--cycle') ?? 'Fall 2027', works: !flag('--no-works'),
  onProgress: progress => {
    const line = `[${progress.label}] ${progress.done}/${progress.total} · ${progress.pagesRead} pages · ${progress.message ?? ''}`.slice(0, 160);
    if (line !== lastLine && process.stderr.isTTY) process.stderr.write(`\r${line.padEnd(160)}`);
    lastLine = line;
  },
});
if (process.stderr.isTTY) process.stderr.write('\n');
console.log(`${mode} refresh finished in ${Math.round(summary.durationMs / 1000)}s: ${summary.pagesRead} pages, ${summary.failures} unreachable, `
  + `${summary.piProfiles} PI records, ${summary.openingsForCycle} explicit openings for the intake, ${changes.newLeads.length} new leads, ${changes.newPapers.length} new papers.`);
