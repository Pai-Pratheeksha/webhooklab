import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import {
  hashPassword,
  verifyPassword,
} from "../src/utils/password.js";

import {
  generateAccessToken,
  verifyAccessToken,
} from "../src/utils/jwt.js";

import { env } from "../src/config/env.js";
import { AppError } from "../src/utils/app-error.js";

async function main() {
  const password = "TestPassword@123";
  const userId = randomUUID();

  // Password hashing
  const hash = await hashPassword(password);

  assert.ok(hash.startsWith("$argon2id$"));
  assert.notEqual(hash, password);
  console.log("PASS: Secure password hashing");

  assert.equal(await verifyPassword(password, hash), true);
  console.log("PASS: Correct password verification");

  assert.equal(await verifyPassword("wrong-password", hash), false);
  console.log("PASS: Incorrect password rejected");

  const secondHash = await hashPassword(password);
  assert.notEqual(hash, secondHash);
  console.log("PASS: Unique password salts");

  // JWT generation and verification
  const token = generateAccessToken(userId);

  assert.equal(verifyAccessToken(token), userId);
  console.log("PASS: Valid JWT verification");

  assert.throws(
    () => verifyAccessToken("invalid-token"),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "INVALID_TOKEN"
  );
  console.log("PASS: Invalid JWT rejected");

  // Generate an already expired token
  const expiredToken = jwt.sign(
    {},
    Buffer.from(env.JWT_SECRET, "hex"),
    {
      algorithm: "HS256",
      subject: userId,
      issuer: "webhooklab",
      audience: "webhooklab-dashboard",
      expiresIn: -1,
    }
  );

  assert.throws(
    () => verifyAccessToken(expiredToken),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "TOKEN_EXPIRED"
  );
  console.log("PASS: Expired JWT rejected");

  console.log("\nAll authentication utility tests passed");
}

main().catch((error) => {
  console.error("Authentication test failed:", error);
  process.exitCode = 1;
});