import test from "node:test";
import assert from "node:assert/strict";

import { normalizeSandboxPolicy, sandboxExec } from "../src/sandbox.js";

test("normalizeSandboxPolicy deduplicates commands", () => {
  const policy = normalizeSandboxPolicy({
    exec: { allowCommands: ["node", "node", ""] },
  });

  assert.deepEqual(policy.exec.allowCommands, ["node"]);
});

test("sandboxExec runs allowed command", async () => {
  const result = await sandboxExec({
    policy: normalizeSandboxPolicy({
      exec: { allowCommands: ["node"], timeoutMs: 5_000 },
    }),
    call: {
      command: "node",
      args: ["-e", "process.stdout.write('ok')"],
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.stdout, "ok");
});

test("sandboxExec rejects disallowed command", async () => {
  await assert.rejects(
    sandboxExec({
      policy: normalizeSandboxPolicy({
        exec: { allowCommands: ["node"] },
      }),
      call: {
        command: "bash",
        args: ["-lc", "echo no"],
      },
    }),
    /not allowed/,
  );
});

