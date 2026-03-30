import type { Artifact, DeliveryPolicy, JobResult } from "./types.js";

function artifactCount(artifacts: Artifact[], type: string): number {
  return artifacts.filter((artifact) => artifact.type === type).length;
}

export function validateDelivery(args: {
  delivery?: DeliveryPolicy;
  result: JobResult;
}): { ok: true } | { ok: false; message: string } {
  const delivery = args.delivery;
  if (!delivery || delivery.mode === "none") {
    return { ok: true };
  }

  if (delivery.mode === "comment" && !String(args.result.comment ?? "").trim()) {
    return { ok: false, message: "delivery: comment is required but empty" };
  }

  for (const requirement of delivery.requirements ?? []) {
    if (requirement.kind === "comment") {
      if (!String(args.result.comment ?? "").trim()) {
        return { ok: false, message: "delivery: required comment is empty" };
      }
      continue;
    }

    if (requirement.kind === "artifact") {
      const found = artifactCount(args.result.artifacts, requirement.type);
      const minCount = Math.max(1, requirement.minCount ?? 1);
      if (found < minCount) {
        return {
          ok: false,
          message: `delivery: artifact '${requirement.type}' requires ${minCount}, found ${found}`,
        };
      }
    }
  }

  return { ok: true };
}

