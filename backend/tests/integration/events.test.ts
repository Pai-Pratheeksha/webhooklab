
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

describe("Event Ingestion API", () => {
  let userId: string;
  let projectId: string;
  let token: string;
  let apiKey: string;

  const baseUrl = "/api/v1/events";

  const payload = {
    type: "order.created",
    payload: {
      orderId: "ORD-TEST-001",
      amount: 1499,
      currency: "INR",
    },
  };

  beforeAll(async () => {
    const user = await createTestUser();

    userId = user.userId;
    token = user.token;

    const project = await createTestProject(userId);
    projectId = project.id;

    const keyResponse = await request(app)
      .post(`/api/v1/projects/${projectId}/api-keys`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Integration Test Key" });

    expect(keyResponse.status).toBe(201);

    apiKey = keyResponse.body.data.key.apiKey;

    expect(apiKey).toMatch(/^whl_/);

    const endpoints = [
      {
        name: "Order Service",
        eventTypes: ["order.created"],
        isActive: true,
      },
      {
        name: "Analytics Service",
        eventTypes: [],
        isActive: true,
      },
      {
        name: "Payment Service",
        eventTypes: ["payment.completed"],
        isActive: true,
      },
      {
        name: "Notification Service",
        eventTypes: ["order.created"],
        isActive: false,
      },
    ];

    for (const endpoint of endpoints) {
      const response = await request(app)
        .post(`/api/v1/projects/${projectId}/endpoints`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          ...endpoint,
          url: `https://8.8.8.8/webhook/${endpoint.name
            .toLowerCase()
            .replace(/\s+/g, "-")}`,
        });
      expect(response.status).toBe(201);
    }
  });

  afterAll(async () => {
    if (projectId) {
      await prisma.outboxEntry.deleteMany({
        where: { delivery: { projectId } },
      });

      await prisma.deliveryAttempt.deleteMany({
        where: { delivery: { projectId } },
      });

      await prisma.delivery.deleteMany({
        where: { projectId },
      });

      await prisma.event.deleteMany({
        where: { projectId },
      });

      await prisma.endpoint.deleteMany({
        where: { projectId },
      });

      await prisma.apiKey.deleteMany({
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
  });

  function sendEvent(body: object, key?: string) {
    const req = request(app)
      .post(baseUrl)
      .set("X-API-Key", apiKey);

    if (key !== undefined) {
      req.set("Idempotency-Key", key);
    }

    return req.send(body);
  }

  it("rejects missing API keys", async () => {
    const response = await request(app)
      .post(baseUrl)
      .send(payload);

    expect(response.status).toBe(401);
  });

  it("rejects invalid API keys", async () => {
    const response = await request(app)
      .post(baseUrl)
      .set("X-API-Key", "invalid-key")
      .send(payload);

    expect(response.status).toBe(401);
  });

  it("rejects invalid event types", async () => {
    const response = await sendEvent({
      ...payload,
      type: "invalid event type",
    });

    expect(response.status).toBe(400);
  });

  it("rejects missing payloads", async () => {
    const response = await sendEvent({
      type: "order.created",
    });

    expect(response.status).toBe(400);
  });

  it("rejects unknown request fields", async () => {
    const response = await sendEvent({
      ...payload,
      projectId: "unauthorized-project",
    });

    expect(response.status).toBe(400);
  });

  it("rejects invalid idempotency keys", async () => {
    const response = await sendEvent(
      payload,
      "invalid key with spaces"
    );

    expect(response.status).toBe(400);
  });

  it("creates an event and matching deliveries", async () => {
    const response = await sendEvent(
      payload,
      "fanout-test"
    );

    expect(response.status).toBe(202);
    expect(response.body.data.duplicate).toBe(false);
    expect(response.body.data.deliveryCount).toBe(2);

    const eventId = response.body.data.event.id;

    const deliveries = await prisma.delivery.findMany({
      where: { eventId },
      include: {
        endpoint: true,
        outboxEntries: true,
      },
    });

    expect(deliveries).toHaveLength(2);

    expect(
      deliveries.map((d) => d.endpoint.name).sort()
    ).toEqual(["Analytics Service", "Order Service"]);

    for (const delivery of deliveries) {
      expect(delivery.status).toBe("PENDING");
      expect(delivery.attemptCount).toBe(0);
      expect(delivery.outboxEntries).toHaveLength(1);
      expect(delivery.outboxEntries[0]?.status)
        .toBe("PENDING");
    }
  });

  it("returns the original event for duplicate requests", async () => {
    const first = await sendEvent(payload, "duplicate-test");
    const second = await sendEvent(payload, "duplicate-test");

    expect(first.status).toBe(202);
    expect(second.status).toBe(200);
    expect(second.body.data.duplicate).toBe(true);

    expect(second.body.data.event.id)
      .toBe(first.body.data.event.id);

    const count = await prisma.delivery.count({
      where: { eventId: first.body.data.event.id },
    });

    expect(count).toBe(2);
  });

  it("handles reordered JSON properties", async () => {
    const first = await sendEvent(payload, "hash-test");

    const second = await sendEvent(
      {
        type: "order.created",
        payload: {
          currency: "INR",
          amount: 1499,
          orderId: "ORD-TEST-001",
        },
      },
      "hash-test"
    );

    expect(first.status).toBe(202);
    expect(second.status).toBe(200);
    expect(second.body.data.event.id)
      .toBe(first.body.data.event.id);
  });

  it("rejects conflicting idempotency requests", async () => {
    const first = await sendEvent(payload, "conflict-test");

    expect(first.status).toBe(202);

    const second = await sendEvent(
      {
        ...payload,
        payload: {
          ...payload.payload,
          amount: 2999,
        },
      },
      "conflict-test"
    );

    expect(second.status).toBe(409);
    expect(second.body.error.code)
      .toBe("IDEMPOTENCY_CONFLICT");
  });

  it("creates separate events without idempotency keys", async () => {
    const first = await sendEvent(payload);
    const second = await sendEvent(payload);

    expect(first.status).toBe(202);
    expect(second.status).toBe(202);

    expect(first.body.data.event.id)
      .not.toBe(second.body.data.event.id);
  });

  it("handles concurrent identical requests safely", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        sendEvent(payload, "concurrency-test")
      )
    );

    const statuses = responses.map((r) => r.status);

    expect(statuses.filter((s) => s === 202))
      .toHaveLength(1);

    expect(statuses.filter((s) => s === 200))
      .toHaveLength(4);

    const eventIds = new Set(
      responses.map((r) => r.body.data.event.id)
    );

    expect(eventIds.size).toBe(1);

    const event = await prisma.event.findUniqueOrThrow({
      where: {
        projectId_idempotencyKey: {
          projectId,
          idempotencyKey: "concurrency-test",
        },
      },
    });

    const deliveries = await prisma.delivery.count({
      where: { eventId: event.id },
    });

    const outboxEntries = await prisma.outboxEntry.count({
      where: {
        delivery: { eventId: event.id },
      },
    });

    expect(deliveries).toBe(2);
    expect(outboxEntries).toBe(2);
  });
});
