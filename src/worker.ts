import { LockManager, parseLockSpec } from "./locks.js";
import { validateDelivery } from "./delivery.js";
import { normalizeSandboxPolicy, sandboxExec, sandboxHttp } from "./sandbox.js";
import type { Artifact, JobResult, JobSpec } from "./types.js";

export async function runJob(args: {
  job: JobSpec;
  locks?: LockManager;
}): Promise<JobResult> {
  const lockManager = args.locks ?? new LockManager();
  const specs = (args.job.locks ?? []).map(parseLockSpec).filter((value) => value !== undefined);
  const handle = await lockManager.acquire(specs);
  const policy = normalizeSandboxPolicy(args.job.policy);

  try {
    const artifacts: Artifact[] = [];
    for (const step of args.job.steps) {
      if (step.type === "exec") {
        const execResult = await sandboxExec({
          policy,
          call: { command: step.command, args: step.args },
        });
        artifacts.push({
          type: "log",
          title: `exec:${step.command}`,
          body: execResult.stdout || execResult.stderr,
        });
        if (!execResult.ok) {
          return {
            ok: false,
            comment: `exec step failed: ${step.command}`,
            artifacts,
          };
        }
        continue;
      }

      const httpResult = await sandboxHttp({
        policy,
        call: { method: step.method, url: step.url },
      });
      artifacts.push({
        type: "http.response",
        title: `${step.method ?? "GET"} ${step.url}`,
        body: httpResult.bodyPreview,
      });
      if (!httpResult.ok) {
        return {
          ok: false,
          comment: `http step failed: ${step.url}`,
          artifacts,
        };
      }
    }

    const result: JobResult = {
      ok: true,
      comment: `job '${args.job.name}' finished`,
      artifacts,
    };
    const delivery = validateDelivery({ delivery: args.job.delivery, result });
    if (!delivery.ok) {
      return {
        ok: false,
        comment: delivery.message,
        artifacts,
      };
    }

    return result;
  } finally {
    handle.release();
  }
}

