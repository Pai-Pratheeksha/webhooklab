import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";
import { env } from "../../src/config/env.js";

import {
  verifyAccessToken,
} from "../../src/utils/jwt.js";

import {
  hashRefreshToken,
} from "../../src/utils/refresh-token.js";

const baseUrl = "/api/v1/auth";
const origin = "http://127.0.0.1:5173";

const email = `${randomUUID()}@webhooklab.test`;
const password = "TestPassword@123";

const agent = request.agent(app);

let userId: string;
let accessToken: string;
let originalCookie: string;
let sessionId: string;

function authPost(path: string) {
  return agent
    .post(`${baseUrl}${path}`)
    .set("Origin", origin)
    .set("X-CSRF-Protection", "1");
}

function extractCookie(response: request.Response) {
  const cookies = response.headers["set-cookie"];

  if (!Array.isArray(cookies)) {
    throw new Error("Refresh cookie was not returned");
  }

  const cookie = cookies.find((value: string) =>
    value.startsWith("webhooklab_refresh=")
  );

  if (!cookie) {
    throw new Error("Refresh cookie was not found");
  }

  return cookie;
}

describe("Authentication session API", () => {
  afterAll(async () => {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (user) {
      await prisma.authSession.deleteMany({
        where: { userId: user.id },
      });

      await prisma.user.delete({
        where: { id: user.id },
      });
    }
  });

  it("registers a user and creates a secure session", async () => {
    const response = await authPost("/register").send({
      name: "Authentication Test User",
      email,
      password,
    });

    expect(response.status).toBe(201);

    expect(response.body.data.user.email).toBe(email);

    expect(
      response.body.data.refreshToken
    ).toBeUndefined();

    expect(
      response.body.data.user.passwordHash
    ).toBeUndefined();

    userId = response.body.data.user.id;
    accessToken = response.body.data.accessToken;

    sessionId =
      verifyAccessToken(accessToken).sessionId;

    const cookie = extractCookie(response);

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/api/v1/auth");

    originalCookie = cookie.split(";")[0]!;

    const rawToken = originalCookie.slice(
      "webhooklab_refresh=".length
    );

    const session = await prisma.authSession.findUniqueOrThrow({
      where: { id: sessionId },
    });

    expect(session.userId).toBe(userId);

    expect(session.refreshTokenHash).toBe(
      hashRefreshToken(rawToken)
    );

    expect(session.revokedAt).toBeNull();

    const lifetime =
      session.expiresAt.getTime() -
      session.createdAt.getTime();

    expect(lifetime).toBeGreaterThan(
      env.AUTH_SESSION_EXPIRES_IN_SECONDS * 1000 - 5000
    );

    expect(lifetime).toBeLessThanOrEqual(
      env.AUTH_SESSION_EXPIRES_IN_SECONDS * 1000 + 5000
    );
  });

  it("authenticates using the access token", async () => {
    const response = await agent
      .get(`${baseUrl}/me`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user.id).toBe(userId);
  });

  it("rotates the refresh token without extending the session", async () => {
    const before = await prisma.authSession.findUniqueOrThrow({
      where: { id: sessionId },
    });

    const response = await authPost("/refresh");

    expect(response.status).toBe(200);

    const newCookie = extractCookie(response);

    expect(newCookie.split(";")[0]).not.toBe(
      originalCookie
    );

    accessToken = response.body.data.accessToken;

    expect(
      verifyAccessToken(accessToken).sessionId
    ).toBe(sessionId);

    const after = await prisma.authSession.findUniqueOrThrow({
      where: { id: sessionId },
    });

    expect(after.refreshTokenHash).not.toBe(
      before.refreshTokenHash
    );

    expect(after.expiresAt.getTime()).toBe(
      before.expiresAt.getTime()
    );
  });

  it("rejects an already rotated refresh token", async () => {
    const response = await request(app)
      .post(`${baseUrl}/refresh`)
      .set("Origin", origin)
      .set("X-CSRF-Protection", "1")
      .set("Cookie", originalCookie);

    expect(response.status).toBe(401);

    expect(response.body.error.code).toBe(
      "INVALID_SESSION"
    );

    expect(
      response.headers["set-cookie"]
    ).toBeUndefined();
  });

  it("revokes the session on logout", async () => {
    const response = await authPost("/logout")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(204);

    const session = await prisma.authSession.findUniqueOrThrow({
      where: { id: sessionId },
    });

    expect(session.revokedAt).not.toBeNull();
  });

  it("rejects access tokens belonging to revoked sessions", async () => {
    const response = await agent
      .get(`${baseUrl}/me`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(response.status).toBe(401);

    expect(response.body.error.code).toBe(
      "INVALID_SESSION"
    );
  });

  it("rejects refresh requests after logout", async () => {
    const response = await authPost("/refresh");

    expect(response.status).toBe(401);
  });

  it("rejects incorrect login credentials", async () => {
    const response = await authPost("/login").send({
      email,
      password: "incorrect-password",
    });

    expect(response.status).toBe(401);

    expect(response.body.error.code).toBe(
      "INVALID_CREDENTIALS"
    );
  });

  it("creates a new session when the user logs in again", async () => {
    const response = await authPost("/login").send({
      email,
      password,
    });

    expect(response.status).toBe(200);

    const newAccessToken =
      response.body.data.accessToken;

    const newSessionId =
      verifyAccessToken(newAccessToken).sessionId;

    expect(newSessionId).not.toBe(sessionId);

    accessToken = newAccessToken;
    sessionId = newSessionId;
  });

  it("rejects access and refresh tokens after session expiration", async () => {
    await prisma.authSession.update({
      where: { id: sessionId },

      data: {
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const meResponse = await agent
      .get(`${baseUrl}/me`)
      .set("Authorization", `Bearer ${accessToken}`);

    expect(meResponse.status).toBe(401);

    expect(meResponse.body.error.code).toBe(
      "INVALID_SESSION"
    );

    const refreshResponse = await authPost("/refresh");

    expect(refreshResponse.status).toBe(401);

    expect(refreshResponse.body.error.code).toBe(
      "INVALID_SESSION"
    );
  });
});