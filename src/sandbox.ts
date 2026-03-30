import { spawn } from "node:child_process";
import { URL } from "node:url";

import type {
  ExecCall,
  ExecResult,
  HttpCall,
  HttpResult,
  NormalizedSandboxPolicy,
  SandboxPolicy,
} from "./types.js";

function uniqueNonEmpty(values: string[] | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values ?? []) {
    const normalized = String(value ?? "").trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function normalizeSandboxPolicy(policy: SandboxPolicy = {}): NormalizedSandboxPolicy {
  return {
    exec: {
      allowCommands: uniqueNonEmpty(policy.exec?.allowCommands),
      timeoutMs: Math.max(1, Number(policy.exec?.timeoutMs ?? 60_000)),
    },
    http: {
      allowHosts: uniqueNonEmpty(policy.http?.allowHosts),
      timeoutMs: Math.max(1, Number(policy.http?.timeoutMs ?? 30_000)),
    },
  };
}

export async function sandboxExec(args: {
  policy: NormalizedSandboxPolicy;
  call: ExecCall;
}): Promise<ExecResult> {
  const command = String(args.call.command ?? "").trim();
  const allowed = args.policy.exec.allowCommands;
  if (!command) {
    throw new Error("sandbox.exec: command is empty");
  }
  if (!allowed.includes(command)) {
    throw new Error(`sandbox.exec: command '${command}' is not allowed`);
  }

  const timeoutMs = args.policy.exec.timeoutMs;
  const child = spawn(command, args.call.args ?? [], {
    cwd: args.call.cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += String(chunk);
  });
  child.stderr.on("data", (chunk) => {
    stderr += String(chunk);
  });

  const timer = setTimeout(() => {
    child.kill("SIGTERM");
  }, timeoutMs);

  try {
    const exitCode = await new Promise<number | null>((resolve, reject) => {
      child.on("error", reject);
      child.on("close", (code) => resolve(code));
    });

    return {
      ok: exitCode === 0,
      command,
      args: args.call.args ?? [],
      exitCode,
      stdout,
      stderr,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sandboxHttp(args: {
  policy: NormalizedSandboxPolicy;
  call: HttpCall;
}): Promise<HttpResult> {
  const parsed = new URL(args.call.url);
  if (!args.policy.http.allowHosts.includes(parsed.host)) {
    throw new Error(`sandbox.http: host '${parsed.host}' is not allowed`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.policy.http.timeoutMs);

  try {
    const response = await fetch(args.call.url, {
      method: args.call.method ?? "GET",
      signal: controller.signal,
    });
    const text = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      url: args.call.url,
      bodyPreview: text.slice(0, 400),
    };
  } finally {
    clearTimeout(timer);
  }
}

