import { randomBytes, createHash } from "node:crypto";

const API_KEY_PREFIX = "whl";

const API_KEY_PATTERN =
  /^whl_[a-f0-9]{8}_[a-f0-9]{64}$/;

export function hashApiKey(apiKey: string): string {
  return createHash("sha256")
    .update(apiKey, "utf8")
    .digest("hex");
}

export function isValidApiKeyFormat(
  apiKey: string
): boolean {
  return API_KEY_PATTERN.test(apiKey);
}

export function generateApiKey() {
  const identifier = randomBytes(4).toString("hex");

  const secret = randomBytes(32).toString("hex");

  const keyPrefix = `${API_KEY_PREFIX}_${identifier}`;

  const apiKey = `${keyPrefix}_${secret}`;

  return {
    apiKey,
    keyPrefix,
    keyHash: hashApiKey(apiKey),
  };
}