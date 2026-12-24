
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import request from "supertest";
import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

describe("Endpoint Management API", () => {
  let userId: string;
  let token: string;
  let projectId: string;
  let endpointId: string;
  let baseUrl: string;
  let otherUserId: string;
  let otherToken: string;
  let otherProjectId: string;

  beforeAll(async () => {
    const user = await createTestUser();

    userId = user.userId;
    token = user.token;

    const project = await createTestProject(userId);

    projectId = project.id;
    baseUrl = `/api/v1/projects/${projectId}/endpoints`;
    const otherUser = await createTestUser();

    otherUserId = otherUser.userId;
    otherToken = otherUser.token;

    const otherProject = await createTestProject(otherUserId);

    otherProjectId = otherProject.id;
  });

  afterAll(async () => {
    if (projectId) {
      await prisma.endpoint.deleteMany({
        where: { projectId },
      });

      await prisma.project.deleteMany({
        where: { id: projectId },
      });
    }

    if (userId) {
      await prisma.authSession.deleteMany({
        where: { userId: userId },
      });
      await prisma.user.deleteMany({
        where: { id: userId },
      });
    }

    if (otherProjectId) {
    await prisma.endpoint.deleteMany({
        where: { projectId: otherProjectId },
    });

    await prisma.project.deleteMany({
        where: { id: otherProjectId },
    });
    }

    if (otherUserId) {
    await prisma.authSession.deleteMany({
        where: { userId: otherUserId },
    });
    await prisma.user.deleteMany({
        where: { id: otherUserId },
    });
    }
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app).get(baseUrl);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("AUTH_REQUIRED");
  });

  it("creates an endpoint successfully", async () => {
    const response = await request(app)
      .post(baseUrl)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Order Webhook",
        url: "https://8.8.8.8/webhook",
        eventTypes: ["order.created"],
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);

    const endpoint = response.body.data.endpoint;

    expect(endpoint.name).toBe("Order Webhook");
    expect(endpoint.isActive).toBe(true);
    expect(endpoint.signingSecret).toMatch(
      /^whsec_[a-f0-9]{64}$/
    );
    expect(endpoint.encryptedSecret).toBeUndefined();
    expect(response.headers["cache-control"]).toBe("no-store");

    endpointId = endpoint.id;
  });

  it("lists endpoints without exposing secrets", async () => {
    const response = await request(app)
      .get(baseUrl)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);

    const endpoints = response.body.data.endpoints;

    expect(endpoints).toHaveLength(1);
    expect(endpoints[0].id).toBe(endpointId);
    expect(endpoints[0].signingSecret).toBeUndefined();
    expect(endpoints[0].encryptedSecret).toBeUndefined();
  });

  it("rejects private webhook destinations", async () => {
    const response = await request(app)
      .post(baseUrl)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Invalid Endpoint",
        url: "https://127.0.0.1/webhook",
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe(
      "INVALID_WEBHOOK_URL"
    );
  });


  it("retrieves an endpoint without exposing secrets", async () => {
    const response = await request(app)
      .get(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);

    const endpoint = response.body.data.endpoint;

    expect(endpoint.id).toBe(endpointId);
    expect(endpoint.signingSecret).toBeUndefined();
    expect(endpoint.encryptedSecret).toBeUndefined();
  });

  it("stores the signing secret in encrypted form", async () => {
    const endpoint = await prisma.endpoint.findUniqueOrThrow({
      where: { id: endpointId },
    });

    expect(endpoint.encryptedSecret).toMatch(/^v1:/);
    expect(endpoint.encryptedSecret).not.toContain("whsec_");
  });

  it("updates an endpoint successfully", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Updated Order Webhook",
        eventTypes: ["order.created", "order.updated"],
      });

    expect(response.status).toBe(200);
    expect(response.body.data.endpoint.name)
      .toBe("Updated Order Webhook");

    expect(response.body.data.endpoint.eventTypes)
      .toEqual(["order.created", "order.updated"]);

    expect(response.body.data.endpoint.signingSecret)
      .toBeUndefined();
  });

  it("rejects an empty update", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
  });

  it("rejects duplicate event subscriptions", async () => {
    const response = await request(app)
      .post(baseUrl)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Duplicate Events",
        url: "https://8.8.8.8/webhook",
        eventTypes: ["order.created", "order.created"],
      });

    expect(response.status).toBe(400);
  });

  it("rejects invalid endpoint URL updates", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        url: "https://192.168.1.1/webhook",
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code)
      .toBe("INVALID_WEBHOOK_URL");
  });

  it("deactivates an endpoint", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ isActive: false });

    expect(response.status).toBe(200);
    expect(response.body.data.endpoint.isActive).toBe(false);
  });

  it("reactivates an endpoint", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ isActive: true });

    expect(response.status).toBe(200);
    expect(response.body.data.endpoint.isActive).toBe(true);
  });

  it("blocks cross-user endpoint creation", async () => {
    const response = await request(app)
      .post(baseUrl)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({
        name: "Unauthorized Endpoint",
        url: "https://8.8.8.8/webhook",
      });

    expect(response.status).toBe(404);
  });

  it("blocks cross-user endpoint listing", async () => {
    const response = await request(app)
      .get(baseUrl)
      .set("Authorization", `Bearer ${otherToken}`);

    expect(response.status).toBe(404);
  });

  it("blocks cross-user endpoint retrieval", async () => {
    const response = await request(app)
      .get(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${otherToken}`);

    expect(response.status).toBe(404);
  });

  it("blocks cross-user endpoint updates", async () => {
    const response = await request(app)
      .patch(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ name: "Unauthorized Update" });

    expect(response.status).toBe(404);
  });

  it("blocks cross-user endpoint deletion", async () => {
    const response = await request(app)
      .delete(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${otherToken}`);

    expect(response.status).toBe(404);
  });

  it("blocks cross-project endpoint access", async () => {
    const response = await request(app)
      .get(
        `/api/v1/projects/${otherProjectId}/endpoints/${endpointId}`
      )
      .set("Authorization", `Bearer ${otherToken}`);

    expect(response.status).toBe(404);
  });

  it("supports endpoint pagination", async () => {
    const response = await request(app)
      .get(`${baseUrl}?page=1&limit=1`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.endpoints).toHaveLength(1);
    expect(response.body.data.pagination.page).toBe(1);
    expect(response.body.data.pagination.limit).toBe(1);
    expect(response.body.data.pagination.total).toBe(1);
  });

  it("soft deletes an endpoint", async () => {
    const response = await request(app)
      .delete(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(204);

    const endpoint = await prisma.endpoint.findUniqueOrThrow({
      where: { id: endpointId },
    });

    expect(endpoint.deletedAt).not.toBeNull();
    expect(endpoint.isActive).toBe(false);
  });

  it("blocks access to deleted endpoints", async () => {
    const response = await request(app)
      .get(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });

  it("excludes deleted endpoints from listings", async () => {
    const response = await request(app)
      .get(baseUrl)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.endpoints).toHaveLength(0);
  });

  it("blocks repeated endpoint deletion", async () => {
    const response = await request(app)
      .delete(`${baseUrl}/${endpointId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });
});
