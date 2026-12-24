import { randomBytes, createHash } from "node:crypto";

const REFRESH_TOKEN_PATTERN = /^whr_[a-f0-9]{64}$/;

export function generateRefreshToken(): string {
  return `whr_${randomBytes(32).toString("hex")}`;
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

export function isValidRefreshToken(
  token: unknown
): token is string {
  return (
    typeof token === "string" &&
    REFRESH_TOKEN_PATTERN.test(token)
  );
}