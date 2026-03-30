import test from "node:test";
import assert from "node:assert/strict";

import { validateDelivery } from "../src/delivery.js";

test("validateDelivery accepts matching artifacts", () => {
  const result = validateDelivery({
    delivery: {
      mode: "artifact",
      requirements: [{ kind: "artifact", type: "log", minCount: 1 }],
    },
    result: {
      ok: true,
      artifacts: [{ type: "log", title: "ok" }],
      comment: "done",
    },
  });

  assert.deepEqual(result, { ok: true });
});

test("validateDelivery rejects missing comment", () => {
  const result = validateDelivery({
    delivery: {
      mode: "comment",
      requirements: [{ kind: "comment", required: true }],
    },
    result: {
      ok: true,
      artifacts: [],
    },
  });

  assert.equal(result.ok, false);
});

