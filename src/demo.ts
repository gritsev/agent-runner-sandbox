import { readFile } from "node:fs/promises";

import { runJob } from "./worker.js";
import type { JobSpec } from "./types.js";

async function main() {
  const path = process.argv[2];
  if (!path) {
    throw new Error("usage: tsx src/demo.ts <job.json>");
  }

  const raw = await readFile(path, "utf8");
  const job = JSON.parse(raw) as JobSpec;
  const result = await runJob({ job });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

await main();

