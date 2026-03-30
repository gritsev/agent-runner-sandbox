import type { LockSpec } from "./types.js";

export type LockHandle = {
  release(): void;
};

function normalizeKey(raw: string): string {
  return String(raw ?? "").trim();
}

export function parseLockSpec(raw: string): LockSpec | undefined {
  const text = String(raw ?? "").trim();
  if (!text) {
    return undefined;
  }

  const [keyRaw, capacityRaw] = text.split("=", 2);
  const key = normalizeKey(keyRaw);
  if (!key) {
    return undefined;
  }

  const capacity =
    capacityRaw && Number.isFinite(Number(capacityRaw)) && Number(capacityRaw) > 0
      ? Math.floor(Number(capacityRaw))
      : 1;

  return { key, capacity };
}

type Usage = {
  capacity: number;
  inUse: number;
};

type Waiter = {
  wanted: LockSpec[];
  resolve: (handle: LockHandle) => void;
};

export class LockManager {
  private readonly usage = new Map<string, Usage>();
  private readonly waiters: Waiter[] = [];

  private ensureUsage(spec: LockSpec): Usage {
    const current = this.usage.get(spec.key);
    if (current) {
      current.capacity = Math.min(current.capacity, spec.capacity);
      return current;
    }

    const created = { capacity: spec.capacity, inUse: 0 };
    this.usage.set(spec.key, created);
    return created;
  }

  private canAcquire(specs: LockSpec[]): boolean {
    return specs.every((spec) => {
      const usage = this.ensureUsage(spec);
      return usage.inUse < usage.capacity;
    });
  }

  private grant(specs: LockSpec[]): LockHandle {
    for (const spec of specs) {
      const usage = this.ensureUsage(spec);
      usage.inUse += 1;
    }

    let released = false;
    return {
      release: () => {
        if (released) return;
        released = true;
        for (const spec of specs) {
          const usage = this.ensureUsage(spec);
          usage.inUse = Math.max(0, usage.inUse - 1);
        }
        this.flushWaiters();
      },
    };
  }

  private flushWaiters() {
    for (let index = 0; index < this.waiters.length; ) {
      const waiter = this.waiters[index];
      if (!this.canAcquire(waiter.wanted)) {
        index += 1;
        continue;
      }

      this.waiters.splice(index, 1);
      waiter.resolve(this.grant(waiter.wanted));
    }
  }

  tryAcquire(specs: LockSpec[]): LockHandle | undefined {
    const wanted = specs.filter((spec) => spec.key.length > 0);
    if (wanted.length === 0) {
      return {
        release: () => {},
      };
    }

    if (!this.canAcquire(wanted)) {
      return undefined;
    }

    return this.grant(wanted);
  }

  async acquire(specs: LockSpec[]): Promise<LockHandle> {
    const wanted = specs.filter((spec) => spec.key.length > 0);
    const immediate = this.tryAcquire(wanted);
    if (immediate) {
      return immediate;
    }

    return await new Promise<LockHandle>((resolve) => {
      this.waiters.push({ wanted, resolve });
    });
  }

  getUsage(key: string): Usage {
    const normalized = normalizeKey(key);
    const usage = this.usage.get(normalized);
    return usage ? { ...usage } : { capacity: 1, inUse: 0 };
  }
}

