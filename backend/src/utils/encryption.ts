
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";

import { env } from "../config/env.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const VERSION = "v1";

const masterKey = Buffer.from(
  env.WEBHOOK_ENCRYPTION_KEY,
  "hex"
);

export function generateSigningSecret(): string {
  return `whsec_${randomBytes(32).toString("hex")}`;
}

export function encryptSecret(secret: string): string {
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(
    ALGORITHM,
    masterKey,
    iv,
    { authTagLength: AUTH_TAG_LENGTH }
  );

  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

export function decryptSecret(value: string): string {
  const parts = value.split(":");

  if (parts.length !== 4) {
    throw new Error("Invalid encrypted secret format");
  }

  const [version, ivHex, tagHex, encryptedHex] = parts;

  if (
    version !== VERSION ||
    !ivHex ||
    !tagHex ||
    !encryptedHex ||
    !/^[a-fA-F0-9]{24}$/.test(ivHex) ||
    !/^[a-fA-F0-9]{32}$/.test(tagHex) ||
    !/^(?:[a-fA-F0-9]{2})+$/.test(encryptedHex)
  ) {
    throw new Error("Invalid encrypted secret format");
  }

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");

  const decipher = createDecipheriv(
    ALGORITHM,
    masterKey,
    iv,
    { authTagLength: AUTH_TAG_LENGTH }
  );

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
