import { randomUUID } from "node:crypto";

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import jwt from "jsonwebtoken";
import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";
import { env } from "../../src/config/env.js";

import {
  createAuthSession,
  rotateAuthSession,
} from "../../src/modules/auth/auth-session.service.js";

import {
  cleanupExpiredSessions,
} from "../../src/modules/auth/auth-session-cleanup.service.js";

import {
  generateAccessToken,
} from "../../src/utils/jwt.js";

const baseUrl = "/api/v1/auth";
const origin = "http://127.0.0.1:5173";

const email = `${randomUUID()}@webhooklab.test`;

const DAY_MS = 24 * 60 * 60 * 1000;

let userId: string;

function logoutRequest() {
  return request(app)
    .post(`${baseUrl}/logout`)
    .set("Origin", origin)
    .set("X-CSRF-Protection", "1");
}

function createExpiredAccessToken(
  sessionId: string
): string {
  return jwt.sign(
    {
      sid: sessionId,
    },
    Buffer.from(env.JWT_SECRET, "hex"),
    {
      algorithm: "HS256",
      subject: userId,
      issuer: "webhooklab",
      audience: "webhooklab-dashboard",
      expiresIn: -60,
    }
  );
}

describe("Authentication session lifecycle", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        name: "Session Lifecycle Test User",
        email,
        passwordHash: "unused-test-password-hash",
      },
    });

    userId = user.id;
  });

  afterAll(async () => {
    if (!userId) {
      return;
    }

    await prisma.authSession.deleteMany({
      where: { userId },
    });

    await prisma.user.delete({
      where: { id: userId },
    });
  });

  it("rejects expired access tokens on protected routes", async () => {
    const session = await createAuthSession(userId);

    const token = createExpiredAccessToken(
      session.sessionId
    );

    const response = await request(app)
      .get(`${baseUrl}/me`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);

    expect(response.body.error.code).toBe(
      "TOKEN_EXPIRED"
    );
  });

  it("revokes a session using an expired signed access token and rotated cookie", async () => {
    const session = await createAuthSession(userId);

    const rotated = await rotateAuthSession(
      session.refreshToken
    );

    const expiredToken = createExpiredAccessToken(
      session.sessionId
    );

    const response = await logoutRequest()
      .set(
        "Authorization",
        `Bearer ${expiredToken}`
      )
      .set(
        "Cookie",
        `webhooklab_refresh=${session.refreshToken}`
      );

    expect(response.status).toBe(204);

    const stored =
      await prisma.authSession.findUniqueOrThrow({
        where: { id: session.sessionId },
      });

    expect(stored.revokedAt).not.toBeNull();

    const refreshResponse = await request(app)
      .post(`${baseUrl}/refresh`)
      .set("Origin", origin)
      .set("X-CSRF-Protection", "1")
      .set(
        "Cookie",
        `webhooklab_refresh=${rotated.refreshToken}`
      );

    expect(refreshResponse.status).toBe(401);
  });

  it("does not revoke or clear another session's refresh cookie", async () => {
    const first = await createAuthSession(userId);
    const second = await createAuthSession(userId);

    const token = generateAccessToken(
      userId,
      first.sessionId
    );

    const response = await logoutRequest()
      .set("Authorization", `Bearer ${token}`)
      .set(
        "Cookie",
        `webhooklab_refresh=${second.refreshToken}`
      );

    expect(response.status).toBe(204);

    expect(
      response.headers["set-cookie"]
    ).toBeUndefined();

    const firstStored =
      await prisma.authSession.findUniqueOrThrow({
        where: { id: first.sessionId },
      });

    const secondStored =
      await prisma.authSession.findUniqueOrThrow({
        where: { id: second.sessionId },
      });

    expect(firstStored.revokedAt).not.toBeNull();

    expect(secondStored.revokedAt).toBeNull();
  });

  it("supports logout using only the refresh cookie", async () => {
    const session = await createAuthSession(userId);

    const response = await logoutRequest()
      .set(
        "Cookie",
        `webhooklab_refresh=${session.refreshToken}`
      );

    expect(response.status).toBe(204);

    const stored =
      await prisma.authSession.findUniqueOrThrow({
        where: { id: session.sessionId },
      });

    expect(stored.revokedAt).not.toBeNull();
  });

  it("prevents caching authenticated user responses", async () => {
    const session = await createAuthSession(userId);

    const token = generateAccessToken(
      userId,
      session.sessionId
    );

    const response = await request(app)
      .get(`${baseUrl}/me`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);

    expect(response.headers["cache-control"]).toBe(
      "no-store"
    );
  });

  it("removes old sessions while preserving active and recently invalidated sessions", async () => {
    const active = await createAuthSession(userId);

    const oldExpired = await createAuthSession(userId);

    const oldRevoked = await createAuthSession(userId);

    const recentExpired = await createAuthSession(userId);

    const recentRevoked = await createAuthSession(userId);

    const eightDaysAgo = new Date(
      Date.now() - 8 * DAY_MS
    );

    const yesterday = new Date(
      Date.now() - DAY_MS
    );

    await prisma.authSession.update({
      where: { id: oldExpired.sessionId },
      data: { expiresAt: eightDaysAgo },
    });

    await prisma.authSession.update({
      where: { id: oldRevoked.sessionId },
      data: { revokedAt: eightDaysAgo },
    });

    await prisma.authSession.update({
      where: { id: recentExpired.sessionId },
      data: { expiresAt: yesterday },
    });

    await prisma.authSession.update({
      where: { id: recentRevoked.sessionId },
      data: { revokedAt: yesterday },
    });

    await cleanupExpiredSessions();

    const remaining =
      await prisma.authSession.findMany({
        where: { userId },
        select: { id: true },
      });

    const remainingIds = remaining.map(
      (session) => session.id
    );

    expect(remainingIds).toContain(active.sessionId);

    expect(remainingIds).toContain(
      recentExpired.sessionId
    );

    expect(remainingIds).toContain(
      recentRevoked.sessionId
    );

    expect(remainingIds).not.toContain(
      oldExpired.sessionId
    );

    expect(remainingIds).not.toContain(
      oldRevoked.sessionId
    );
  });
});