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

import {
  generateRefreshToken,
  hashRefreshToken,
  isValidRefreshToken,
} from "../src/utils/refresh-token.js";

import { env } from "../src/config/env.js";
import { AppError } from "../src/utils/app-error.js";

async function main() {
  const password = "TestPassword@123";
  const userId = randomUUID();
  const sessionId = randomUUID();

  // Password hashing
  const hash = await hashPassword(password);

  assert.ok(hash.startsWith("$argon2id$"));
  assert.notEqual(hash, password);
  console.log("PASS: Secure password hashing");

  assert.equal(
    await verifyPassword(password, hash),
    true
  );
  console.log("PASS: Correct password verification");

  assert.equal(
    await verifyPassword("wrong-password", hash),
    false
  );
  console.log("PASS: Incorrect password rejected");

  const secondHash = await hashPassword(password);

  assert.notEqual(hash, secondHash);
  console.log("PASS: Unique password salts");

  // JWT generation and verification
  const token = generateAccessToken(
    userId,
    sessionId
  );

  assert.deepEqual(verifyAccessToken(token), {
    userId,
    sessionId,
  });

  console.log("PASS: Session-bound JWT verification");

  assert.throws(
    () => verifyAccessToken("invalid-token"),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "INVALID_TOKEN"
  );

  console.log("PASS: Invalid JWT rejected");

  const expiredToken = jwt.sign(
    { sid: sessionId },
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

  const legacyToken = jwt.sign(
    {},
    Buffer.from(env.JWT_SECRET, "hex"),
    {
      algorithm: "HS256",
      subject: userId,
      issuer: "webhooklab",
      audience: "webhooklab-dashboard",
      expiresIn: 900,
    }
  );

  assert.throws(
    () => verifyAccessToken(legacyToken),
    (error: unknown) =>
      error instanceof AppError &&
      error.code === "INVALID_TOKEN"
  );

  console.log("PASS: JWT without session ID rejected");

  // Refresh token generation
  const refreshToken = generateRefreshToken();

  assert.equal(
    isValidRefreshToken(refreshToken),
    true
  );

  assert.notEqual(
    refreshToken,
    generateRefreshToken()
  );

  console.log("PASS: Unique secure refresh tokens");

  const refreshHash = hashRefreshToken(refreshToken);

  assert.match(refreshHash, /^[a-f0-9]{64}$/);
  assert.notEqual(refreshHash, refreshToken);

  assert.equal(
    hashRefreshToken(refreshToken),
    refreshHash
  );

  console.log("PASS: Refresh token hashing");

  assert.equal(
    isValidRefreshToken("invalid-token"),
    false
  );

  assert.equal(
    isValidRefreshToken(undefined),
    false
  );

  console.log("PASS: Invalid refresh tokens rejected");

  console.log(
    "\nAll authentication utility tests passed"
  );
}

main().catch((error) => {
  console.error("Authentication test failed:", error);
  process.exitCode = 1;
});