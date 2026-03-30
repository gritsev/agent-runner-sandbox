export type LockSpec = {
  key: string;
  capacity: number;
};

export type SandboxExecPolicy = {
  allowCommands?: string[];
  timeoutMs?: number;
};

export type SandboxHttpPolicy = {
  allowHosts?: string[];
  timeoutMs?: number;
};

export type SandboxPolicy = {
  exec?: SandboxExecPolicy;
  http?: SandboxHttpPolicy;
};

export type NormalizedSandboxPolicy = {
  exec: {
    allowCommands: string[];
    timeoutMs: number;
  };
  http: {
    allowHosts: string[];
    timeoutMs: number;
  };
};

export type ExecCall = {
  command: string;
  args?: string[];
  cwd?: string;
};

export type ExecResult = {
  ok: boolean;
  command: string;
  args: string[];
  exitCode: number | null;
  stdout: string;
  stderr: string;
};

export type HttpCall = {
  method?: string;
  url: string;
};

export type HttpResult = {
  ok: boolean;
  status: number;
  url: string;
  bodyPreview: string;
};

export type Artifact = {
  type: string;
  title: string;
  body?: string;
};

export type DeliveryRequirement =
  | {
      kind: "artifact";
      type: string;
      minCount?: number;
    }
  | {
      kind: "comment";
      required: true;
    };

export type DeliveryPolicy = {
  mode: "none" | "artifact" | "comment";
  requirements?: DeliveryRequirement[];
};

export type WorkerStep =
  | {
      type: "exec";
      command: string;
      args?: string[];
    }
  | {
      type: "http";
      method?: string;
      url: string;
    };

export type JobSpec = {
  name: string;
  locks?: string[];
  policy?: SandboxPolicy;
  steps: WorkerStep[];
  delivery?: DeliveryPolicy;
};

export type JobResult = {
  ok: boolean;
  comment?: string;
  artifacts: Artifact[];
};

