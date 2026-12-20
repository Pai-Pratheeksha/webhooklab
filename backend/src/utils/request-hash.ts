
import { createHash } from "node:crypto";

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    const serialized = JSON.stringify(value);

    if (serialized === undefined) {
      throw new Error("Unsupported JSON value");
    }

    return serialized;
  }

  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }

  const object = value as Record<string, unknown>;

  return `{${Object.keys(object)
    .sort()
    .map(
      (key) =>
        `${JSON.stringify(key)}:${canonicalize(object[key])}`
    )
    .join(",")}}`;
}

export function generateRequestHash(
  type: string,
  payload: unknown
): string {
  const canonicalRequest = canonicalize({
    type,
    payload,
  });

  return createHash("sha256")
    .update(canonicalRequest, "utf8")
    .digest("hex");
}
