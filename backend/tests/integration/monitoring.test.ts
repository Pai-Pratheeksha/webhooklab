
import { randomUUID } from "node:crypto";
import {
  beforeAll,
  afterAll,
  describe,
  it,
  expect,
} from "vitest";

import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

describe("Monitoring APIs", () => {
  let userId: string;
  let otherUserId: string;
  let token: string;
  let otherToken: string;

  let projectId: string;
  let endpointId: string;
  let eventId: string;
  let deliveryId: string;

  const baseUrl = () =>
    `/api/v1/projects/${projectId}`;

  beforeAll(async () => {
    const user = await createTestUser();
    const otherUser = await createTestUser();

    userId = user.userId;
    token = user.token;

    otherUserId = otherUser.userId;
    otherToken = otherUser.token;

    const project = await createTestProject(userId);
    projectId = project.id;

    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Monitoring Test Endpoint",
        url: "https://example.com/webhook",
        encryptedSecret: "test-placeholder",
        eventTypes: ["order.created"],
      },
    });

    endpointId = endpoint.id;

    const event = await prisma.event.create({
      data: {
        projectId,
        type: "order.created",
        payload: {
          orderId: "TEST-1001",
          amount: 1000,
        },
        requestHash: "a".repeat(64),
        idempotencyKey: randomUUID(),
      },
    });

    eventId = event.id;

    const delivery = await prisma.delivery.create({
      data: {
        projectId,
        eventId,
        endpointId,
        status: "SUCCEEDED",
        attemptCount: 2,
        nextAttemptAt: null,
        deliveredAt: new Date(),
      },
    });

    deliveryId = delivery.id;

    await prisma.deliveryAttempt.createMany({
      data: [
        {
          deliveryId,
          attemptNumber: 1,
          status: "FAILED",
          statusCode: 503,
          durationMs: 100,
          completedAt: new Date(),
        },
        {
          deliveryId,
          attemptNumber: 2,
          status: "SUCCEEDED",
          statusCode: 200,
          responseBody: '{"received":true}',
          durationMs: 150,
          completedAt: new Date(),
        },
      ],
    });
  });

  afterAll(async () => {
    if (deliveryId) {
      await prisma.deliveryAttempt.deleteMany({
        where: { deliveryId },
      });

      await prisma.delivery.deleteMany({
        where: { id: deliveryId },
      });
    }

    if (eventId) {
      await prisma.event.deleteMany({
        where: { id: eventId },
      });
    }

    if (endpointId) {
      await prisma.endpoint.deleteMany({
        where: { id: endpointId },
      });
    }

    if (projectId) {
      await prisma.project.deleteMany({
        where: { id: projectId },
      });
    }

    await prisma.authSession.deleteMany({
      where: {
        userId: {
          in: [userId, otherUserId].filter(Boolean),
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [userId, otherUserId].filter(Boolean),
        },
      },
    });
  });

  it("lists project events without exposing payloads", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/events`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.events).toHaveLength(1);
    expect(res.body.data.events[0].id).toBe(eventId);
    expect(res.body.data.events[0]).not.toHaveProperty("payload");
    expect(res.body.data.pagination.total).toBe(1);
  });

  it("returns full event details", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/events/${eventId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.event.payload.orderId)
      .toBe("TEST-1001");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("filters events by type", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/events?type=payment.completed`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.events).toHaveLength(0);
  });

  it("lists deliveries without exposing internal secrets", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deliveries).toHaveLength(1);

    const delivery = res.body.data.deliveries[0];

    expect(delivery.id).toBe(deliveryId);
    expect(delivery.status).toBe("SUCCEEDED");
    expect(delivery).not.toHaveProperty("leaseToken");
    expect(delivery.endpoint)
      .not.toHaveProperty("encryptedSecret");
  });

  it("filters deliveries by status", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries?status=FAILED`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deliveries).toHaveLength(0);
  });

  it("filters deliveries by event and endpoint", async () => {
    const res = await request(app)
      .get(
        `${baseUrl()}/deliveries` +
        `?eventId=${eventId}&endpointId=${endpointId}`,
      )
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.deliveries).toHaveLength(1);
  });

  it("returns individual delivery details", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries/${deliveryId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.delivery.attemptCount).toBe(2);
  });

  it("returns ordered delivery attempt history", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries/${deliveryId}/attempts`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);

    const attempts = res.body.data.attempts;

    expect(attempts).toHaveLength(2);
    expect(attempts.map((a: { statusCode: number }) =>
      a.statusCode,
    )).toEqual([503, 200]);
  });

  it("paginates delivery attempt history", async () => {
    const res = await request(app)
      .get(
        `${baseUrl()}/deliveries/${deliveryId}/attempts` +
        "?page=2&limit=1",
      )
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.attempts).toHaveLength(1);
    expect(res.body.data.attempts[0].attemptNumber).toBe(2);
    expect(res.body.data.pagination.total).toBe(2);
    expect(res.body.data.pagination.totalPages).toBe(2);
  });

  it("rejects invalid pagination", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/events?page=0`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it("rejects invalid delivery status", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries?status=INVALID`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(400);
  });

  it("returns 404 for a nonexistent event", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/events/${randomUUID()}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 for a nonexistent delivery", async () => {
    const res = await request(app)
      .get(`${baseUrl()}/deliveries/${randomUUID()}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it("rejects unauthenticated monitoring requests", async () => {
    const paths = [
      "/events",
      `/events/${eventId}`,
      "/deliveries",
      `/deliveries/${deliveryId}`,
      `/deliveries/${deliveryId}/attempts`,
    ];

    for (const path of paths) {
      const res = await request(app)
        .get(`${baseUrl()}${path}`);

      expect(res.status).toBe(401);
    }
  });

  it("prevents cross-user access to all monitoring APIs", async () => {
    const paths = [
      "/events",
      `/events/${eventId}`,
      "/deliveries",
      `/deliveries/${deliveryId}`,
      `/deliveries/${deliveryId}/attempts`,
    ];

    for (const path of paths) {
      const res = await request(app)
        .get(`${baseUrl()}${path}`)
        .set("Authorization", `Bearer ${otherToken}`);

      expect(res.status).toBe(404);
    }
  });
});
