import test from "node:test";
import assert from "node:assert/strict";

import { LockManager, parseLockSpec } from "../src/locks.js";

test("parseLockSpec parses capacity", () => {
  assert.deepEqual(parseLockSpec("repo:main=2"), {
    key: "repo:main",
    capacity: 2,
  });
});

test("LockManager blocks until release", async () => {
  const locks = new LockManager();
  const spec = parseLockSpec("repo:main")!;
  const h1 = await locks.acquire([spec]);

  let secondResolved = false;
  const pending = locks.acquire([spec]).then((handle) => {
    secondResolved = true;
    handle.release();
  });

  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(secondResolved, false);
  h1.release();
  await pending;
  assert.equal(secondResolved, true);
});

