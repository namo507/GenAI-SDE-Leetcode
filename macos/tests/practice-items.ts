/** Prints every coding problem and SQL drill with its reference solution, for macos/tests/techprep.mjs. */
import { practiceSets } from "../../content";

const items = practiceSets.flatMap((set) => set.items);
console.log(JSON.stringify({
  code: items.filter((item) => item.kind === "code").map((item) => ({ id: item.id, Python: item.python.solution, R: item.r.solution })),
  sql: items.filter((item) => item.kind === "sql").map((item) => ({ id: item.id, solution: item.solution })),
}));
