import { randomUUID } from "node:crypto";
import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";
import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

type TestDeliveryStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "RETRYING"
  | "FAILED"
  | "DEAD_LETTER"
  | "CANCELLED";

describe("Delivery replay API", () => {
  let userId: string;
  let otherUserId: string;

  let token: string;
  let otherToken: string;

  let projectId: string;
  let endpointId: string;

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
        name: "Replay Test Endpoint",
        url: "https://example.com/webhook",
        encryptedSecret: "test-only-secret",
        eventTypes: ["replay.test"],
        isActive: true,
      },
    });

    endpointId = endpoint.id;
  });

  afterAll(async () => {
    if (projectId) {
      const deliveries = await prisma.delivery.findMany({
        where: { projectId },
        select: { id: true },
      });

      const deliveryIds = deliveries.map(
        (delivery) => delivery.id
      );

      await prisma.outboxEntry.deleteMany({
        where: {
          deliveryId: { in: deliveryIds },
        },
      });

      await prisma.deliveryAttempt.deleteMany({
        where: {
          deliveryId: { in: deliveryIds },
        },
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

  function replayUrl(deliveryId: string) {
    return `/api/v1/projects/${projectId}/deliveries/${deliveryId}/replay`;
  }

  async function createDelivery(
    status: TestDeliveryStatus = "FAILED",
    targetEndpointId = endpointId
  ) {
    const event = await prisma.event.create({
      data: {
        projectId,
        type: "replay.test",
        payload: {
          test: true,
        },
        requestHash: "a".repeat(64),
        idempotencyKey: randomUUID(),
      },
    });

    const attemptCount =
      status === "DEAD_LETTER"
        ? 5
        : status === "PENDING" ||
            status === "CANCELLED"
          ? 0
          : 1;

    const delivery = await prisma.delivery.create({
      data: {
        projectId,
        eventId: event.id,
        endpointId: targetEndpointId,
        status,
        replayNumber: 0,
        attemptCount,
        maxAttempts: 5,

        nextAttemptAt:
          status === "PENDING" ||
          status === "RETRYING"
            ? new Date()
            : null,

        deliveredAt:
          status === "SUCCEEDED"
            ? new Date()
            : null,

        ...(status === "PROCESSING"
          ? {
              leaseToken: randomUUID(),
              leaseExpiresAt: new Date(
                Date.now() + 60_000
              ),
            }
          : {}),
      },
    });

    if (attemptCount > 0) {
      await prisma.deliveryAttempt.createMany({
        data: Array.from(
          { length: attemptCount },
          (_, index) => ({
            deliveryId: delivery.id,
            attemptNumber: index + 1,

            status:
              status === "SUCCEEDED"
                ? "SUCCEEDED"
                : status === "PROCESSING"
                  ? "STARTED"
                  : "FAILED",

            statusCode:
              status === "SUCCEEDED"
                ? 200
                : status === "PROCESSING"
                  ? null
                  : status === "FAILED"
                    ? 400
                    : 503,

            completedAt:
              status === "PROCESSING"
                ? null
                : new Date(),
          })
        ),
      });
    }

    return delivery;
  }

  it("replays a permanently failed delivery", async () => {
    const original = await createDelivery("FAILED");

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(202);

    expect(response.body.success).toBe(true);

    expect(
      response.body.data.originalDeliveryId
    ).toBe(original.id);

    const replay = response.body.data.delivery;

    expect(replay.id).not.toBe(original.id);
    expect(replay.eventId).toBe(original.eventId);
    expect(replay.endpointId).toBe(original.endpointId);
    expect(replay.status).toBe("PENDING");
    expect(replay.replayNumber).toBe(1);
    expect(replay.attemptCount).toBe(0);
    expect(replay.maxAttempts).toBe(5);
  });

  it("replays a dead-letter delivery", async () => {
    const original = await createDelivery("DEAD_LETTER");

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(202);

    expect(response.body.data.delivery).toMatchObject({
      status: "PENDING",
      replayNumber: 1,
      attemptCount: 0,
      maxAttempts: 5,
    });
  });

  it("preserves the original delivery and attempt history", async () => {
    const original = await createDelivery("DEAD_LETTER");

    const attemptsBefore =
      await prisma.deliveryAttempt.findMany({
        where: { deliveryId: original.id },
        orderBy: { attemptNumber: "asc" },
      });

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(202);

    const unchanged =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: original.id },
      });

    const attemptsAfter =
      await prisma.deliveryAttempt.findMany({
        where: { deliveryId: original.id },
        orderBy: { attemptNumber: "asc" },
      });

    expect(unchanged).toEqual(original);
    expect(attemptsAfter).toEqual(attemptsBefore);
  });

  it("creates a pending outbox entry for the replay", async () => {
    const original = await createDelivery();

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(202);

    const replayId = response.body.data.delivery.id;

    const entries = await prisma.outboxEntry.findMany({
      where: { deliveryId: replayId },
    });

    expect(entries).toHaveLength(1);

    expect(entries[0]).toMatchObject({
      deliveryId: replayId,
      status: "PENDING",
      dispatchNumber: 1,
      attemptCount: 0,
    });
  });

  it("rejects duplicate replay requests", async () => {
    const original = await createDelivery();

    const first = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    const second = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(first.status).toBe(202);
    expect(second.status).toBe(409);

    const deliveries = await prisma.delivery.count({
      where: {
        eventId: original.eventId,
        endpointId: original.endpointId,
      },
    });

    expect(deliveries).toBe(2);
  });

  it("prevents concurrent duplicate replays", async () => {
    const original = await createDelivery();

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(replayUrl(original.id))
          .set("Authorization", `Bearer ${token}`)
      )
    );

    expect(
      responses.filter((res) => res.status === 202)
    ).toHaveLength(1);

    expect(
      responses.filter((res) => res.status === 409)
    ).toHaveLength(4);

    const deliveries = await prisma.delivery.findMany({
      where: {
        eventId: original.eventId,
        endpointId: original.endpointId,
      },
    });

    expect(deliveries).toHaveLength(2);

    const replay = deliveries.find(
      (delivery) => delivery.replayNumber === 1
    );

    expect(replay).toBeDefined();

    const outboxCount = await prisma.outboxEntry.count({
      where: { deliveryId: replay!.id },
    });

    expect(outboxCount).toBe(1);
  });

  it.each([
    "PENDING",
    "PROCESSING",
    "SUCCEEDED",
    "RETRYING",
    "CANCELLED",
  ] as const)(
    "rejects replay when delivery status is %s",
    async (status) => {
      const original = await createDelivery(status);

      const response = await request(app)
        .post(replayUrl(original.id))
        .set("Authorization", `Bearer ${token}`);

      expect(response.status).toBe(409);
    }
  );

  it("allows replaying the latest failed replay", async () => {
    const original = await createDelivery();

    const first = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(first.status).toBe(202);

    const firstReplayId = first.body.data.delivery.id;

    // Simulate a completed permanent failure.
    await prisma.$transaction(async (tx) => {
      await tx.delivery.update({
        where: { id: firstReplayId },
        data: {
          status: "FAILED",
          attemptCount: 1,
          nextAttemptAt: null,
        },
      });

      await tx.deliveryAttempt.create({
        data: {
          deliveryId: firstReplayId,
          attemptNumber: 1,
          status: "FAILED",
          statusCode: 400,
          completedAt: new Date(),
        },
      });

      await tx.outboxEntry.updateMany({
        where: { deliveryId: firstReplayId },
        data: {
          status: "PUBLISHED",
          attemptCount: 1,
          publishedAt: new Date(),
        },
      });
    });

    const second = await request(app)
      .post(replayUrl(firstReplayId))
      .set("Authorization", `Bearer ${token}`);

    expect(second.status).toBe(202);

    expect(second.body.data.delivery).toMatchObject({
      eventId: original.eventId,
      endpointId: original.endpointId,
      replayNumber: 2,
      status: "PENDING",
      attemptCount: 0,
    });

    const history = await prisma.delivery.findMany({
      where: {
        eventId: original.eventId,
        endpointId: original.endpointId,
      },
      orderBy: { replayNumber: "asc" },
    });

    expect(history).toHaveLength(3);

    expect(history.map((item) => item.status)).toEqual([
      "FAILED",
      "FAILED",
      "PENDING",
    ]);
  });

  it("rejects replay for an inactive endpoint", async () => {
    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Inactive Endpoint",
        url: "https://example.com/inactive",
        encryptedSecret: "test-only-secret",
        isActive: false,
      },
    });

    const original = await createDelivery(
      "FAILED",
      endpoint.id
    );

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(409);
  });

  it("rejects replay for a deleted endpoint", async () => {
    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Deleted Endpoint",
        url: "https://example.com/deleted",
        encryptedSecret: "test-only-secret",
        isActive: false,
        deletedAt: new Date(),
      },
    });

    const original = await createDelivery(
      "FAILED",
      endpoint.id
    );

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(409);
  });

  it("rejects unauthenticated replay requests", async () => {
    const original = await createDelivery();

    const response = await request(app)
      .post(replayUrl(original.id));

    expect(response.status).toBe(401);
  });

  it("prevents another user from replaying the delivery", async () => {
    const original = await createDelivery();

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${otherToken}`);

    expect(response.status).toBe(404);
  });

  it("returns 404 for a nonexistent delivery", async () => {
    const response = await request(app)
      .post(replayUrl(randomUUID()))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);
  });

  it("rejects an invalid delivery ID", async () => {
    const response = await request(app)
      .post(replayUrl("invalid-id"))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(400);
  });

  it("returns no-store cache headers", async () => {
    const original = await createDelivery();

    const response = await request(app)
      .post(replayUrl(original.id))
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(202);

    expect(response.headers["cache-control"]).toBe(
      "no-store"
    );
  });
});