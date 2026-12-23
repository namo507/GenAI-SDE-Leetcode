/** Stands in for node:fs/promises in the scraper. File URLs name files of the workspace folder, such as file:///data/live/live.json. */
import { mac } from './bridge.mjs';

const pathOf = (url) => url.pathname.slice(1);
const drafts = new Map();

export const readFile = (url) => mac('read', { path: pathOf(url) });
export const mkdir = async () => {};
/** The scraper writes a temporary file and renames it. The Mac replaces files in one step, so only the rename is sent. */
export const writeFile = async (url, text) => { drafts.set(pathOf(url), text); };
export async function rename(from, to) {
  const text = drafts.get(pathOf(from));
  drafts.delete(pathOf(from));
  await mac('write', { path: pathOf(to), text });
}
