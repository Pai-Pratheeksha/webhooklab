import { describe, expect, it } from "vitest";
import request from "supertest";

import app from "../../src/app.js";

const allowedOrigin = "http://localhost:5173";
const blockedOrigin = "https://untrusted.example";

describe("CORS configuration", () => {
  it("allows preflight requests from the frontend", async () => {
    const response = await request(app)
      .options("/api/v1/auth/refresh")
      .set("Origin", allowedOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set(
        "Access-Control-Request-Headers",
        "authorization,content-type,x-csrf-protection"
      );

    expect(response.status).toBe(204);

    expect(
      response.headers["access-control-allow-origin"]
    ).toBe(allowedOrigin);

    expect(
      response.headers["access-control-allow-headers"]
    ).toContain("Authorization");

    expect(
      response.headers["access-control-allow-headers"]
    ).toContain("X-CSRF-Protection");

    expect(
      response.headers["access-control-allow-credentials"]
    ).toBe("true");
  });

  it("does not allow untrusted origins", async () => {
    const response = await request(app)
      .options("/api/v1/projects")
      .set("Origin", blockedOrigin)
      .set("Access-Control-Request-Method", "GET");

    expect(
      response.headers["access-control-allow-origin"]
    ).toBeUndefined();
  });

  it("preserves authentication for allowed origins", async () => {
    const response = await request(app)
      .get("/api/v1/projects")
      .set("Origin", allowedOrigin);

    expect(response.status).toBe(401);

    expect(
      response.headers["access-control-allow-origin"]
    ).toBe(allowedOrigin);

    expect(response.body.error.code).toBe(
      "AUTH_REQUIRED"
    );
  });

  it("exposes request IDs and enables credentials", async () => {
    const response = await request(app)
      .get("/health/live")
      .set("Origin", allowedOrigin);

    expect(response.status).toBe(200);

    expect(
      response.headers["access-control-expose-headers"]
    ).toContain("X-Request-ID");

    expect(
      response.headers["access-control-allow-credentials"]
    ).toBe("true");
  });

  it("rejects authentication requests without CSRF protection", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", allowedOrigin);

    expect(response.status).toBe(403);

    expect(response.body.error.code).toBe(
      "CSRF_VALIDATION_FAILED"
    );
  });

  it("rejects authentication requests from untrusted origins", async () => {
    const response = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Origin", blockedOrigin)
      .set("X-CSRF-Protection", "1");

    expect(response.status).toBe(403);

    expect(response.body.error.code).toBe(
      "INVALID_ORIGIN"
    );
  });
});