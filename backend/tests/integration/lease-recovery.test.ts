import { randomUUID } from "node:crypto";

import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import { prisma } from "../../src/config/prisma.js";

import {
  claimDelivery,
  completeDelivery,
  recoverExpiredDeliveries,
} from "../../src/modules/deliveries/delivery.service.js";

import {
  claimOutboxEntries,
  markOutboxPublished,
  rescheduleOutboxEntry,
} from "../../src/modules/outbox/outbox.service.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

describe("Lease recovery", () => {
  let userId: string;
  let projectId: string;
  let endpointId: string;

  beforeAll(async () => {
    const user = await createTestUser();
    userId = user.userId;

    const project = await createTestProject(userId);
    projectId = project.id;

    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Lease Recovery Endpoint",
        url: "https://example.com/webhook",
        encryptedSecret: "test-only-secret",
        eventTypes: ["recovery.test"],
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

  async function createDelivery(maxAttempts = 5) {
    const past = new Date(Date.now() - 120_000);

    const event = await prisma.event.create({
      data: {
        projectId,
        type: "recovery.test",
        payload: { test: true },
        requestHash: "a".repeat(64),
        idempotencyKey: randomUUID(),
      },
    });

    const delivery = await prisma.delivery.create({
      data: {
        projectId,
        eventId: event.id,
        endpointId,
        status: "PENDING",
        attemptCount: 0,
        maxAttempts,
        nextAttemptAt: past,
      },
    });

    const outbox = await prisma.outboxEntry.create({
      data: {
        deliveryId: delivery.id,
        dispatchNumber: 1,
        status: "PUBLISHED",
        attemptCount: 1,
        availableAt: past,
        publishedAt: past,
      },
    });

    return { delivery, outbox };
  }

  async function expireDeliveryLease(
    deliveryId: string
  ) {
    await prisma.delivery.update({
      where: { id: deliveryId },
      data: {
        leaseExpiresAt: new Date(
          Date.now() - 1000
        ),
      },
    });
  }

  it("recovers an expired delivery lease", async () => {
    const { delivery, outbox } = await createDelivery();

    const claimed = await claimDelivery(
      delivery.id,
      1,
      outbox.id
    );

    expect(claimed).not.toBeNull();

    await expireDeliveryLease(delivery.id);

    const recovered = await recoverExpiredDeliveries();

    expect(recovered).toBe(1);

    const updated =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
      });

    expect(updated).toMatchObject({
      status: "RETRYING",
      attemptCount: 1,
      leaseToken: null,
      leaseExpiresAt: null,
    });

    expect(updated.nextAttemptAt).not.toBeNull();

    const attempt =
      await prisma.deliveryAttempt.findUniqueOrThrow({
        where: {
          deliveryId_attemptNumber: {
            deliveryId: delivery.id,
            attemptNumber: 1,
          },
        },
      });

    expect(attempt.status).toBe("ABANDONED");

    expect(attempt.completedAt).not.toBeNull();

    const entries = await prisma.outboxEntry.findMany({
      where: { deliveryId: delivery.id },
      orderBy: { dispatchNumber: "asc" },
    });

    expect(entries).toHaveLength(2);

    expect(entries[1]).toMatchObject({
      dispatchNumber: 2,
      status: "PENDING",
      attemptCount: 0,
      availableAt: updated.nextAttemptAt,
    });
  });

  it("dead-letters an expired final attempt", async () => {
    const { delivery, outbox } = await createDelivery(1);

    const claimed = await claimDelivery(
      delivery.id,
      1,
      outbox.id
    );

    expect(claimed).not.toBeNull();

    await expireDeliveryLease(delivery.id);

    await recoverExpiredDeliveries();

    const updated =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
      });

    expect(updated).toMatchObject({
      status: "DEAD_LETTER",
      attemptCount: 1,
      maxAttempts: 1,
      nextAttemptAt: null,
      leaseToken: null,
      leaseExpiresAt: null,
    });

    const attempt =
      await prisma.deliveryAttempt.findUniqueOrThrow({
        where: {
          deliveryId_attemptNumber: {
            deliveryId: delivery.id,
            attemptNumber: 1,
          },
        },
      });

    expect(attempt.status).toBe("ABANDONED");

    const count = await prisma.outboxEntry.count({
      where: { deliveryId: delivery.id },
    });

    expect(count).toBe(1);
  });

  it("rejects completion by an expired worker", async () => {
    const { delivery, outbox } = await createDelivery();

    const claimed = await claimDelivery(
      delivery.id,
      1,
      outbox.id
    );

    expect(claimed).not.toBeNull();

    await expireDeliveryLease(delivery.id);

    const completed = await completeDelivery(
      claimed!,
      {
        outcome: "SUCCEEDED",
        statusCode: 200,
        durationMs: 100,
      }
    );

    expect(completed).toBe(false);

    await recoverExpiredDeliveries();

    const updated =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
      });

    expect(updated.status).toBe("RETRYING");
    expect(updated.deliveredAt).toBeNull();
  });

  it("prevents concurrent duplicate lease recovery", async () => {
    const { delivery, outbox } = await createDelivery();

    const claimed = await claimDelivery(
      delivery.id,
      1,
      outbox.id
    );

    expect(claimed).not.toBeNull();

    await expireDeliveryLease(delivery.id);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        recoverExpiredDeliveries()
      )
    );

    expect(
      results.reduce((sum, count) => sum + count, 0)
    ).toBe(1);

    const entries = await prisma.outboxEntry.findMany({
      where: { deliveryId: delivery.id },
    });

    expect(entries).toHaveLength(2);
  });

  it("does not recover an unexpired delivery lease", async () => {
    const { delivery, outbox } = await createDelivery();

    const claimed = await claimDelivery(
      delivery.id,
      1,
      outbox.id
    );

    expect(claimed).not.toBeNull();

    const recovered = await recoverExpiredDeliveries();

    expect(recovered).toBe(0);

    const updated =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
      });

    expect(updated.status).toBe("PROCESSING");

    expect(updated.leaseToken).toBe(
      claimed!.leaseToken
    );

    await completeDelivery(claimed!, {
      outcome: "SUCCEEDED",
      statusCode: 200,
      durationMs: 100,
    });
  });

  it("rejects expired publishers and reclaims their outbox entries", async () => {
    const { outbox } = await createDelivery();

    const oldToken = randomUUID();

    const expiredAt = new Date(
      Date.now() - 1000
    );

    await prisma.outboxEntry.update({
      where: { id: outbox.id },
      data: {
        status: "PROCESSING",
        leaseToken: oldToken,
        leaseExpiresAt: expiredAt,
        publishedAt: null,
      },
    });

    const stalePublish = await markOutboxPublished(
      outbox.id,
      oldToken
    );

    expect(stalePublish).toBe(false);

    const staleReschedule = await rescheduleOutboxEntry(
      {
        id: outbox.id,
        deliveryId: outbox.deliveryId,
        dispatchNumber: 1,
        attemptCount: 1,
        leaseToken: oldToken,
        leaseExpiresAt: expiredAt,
      },
      "Simulated stale publisher"
    );

    expect(staleReschedule).toBe(false);

    const claimed = await claimOutboxEntries();

    const reclaimed = claimed.find(
      (entry) => entry.id === outbox.id
    );

    expect(reclaimed).toBeDefined();

    expect(reclaimed!.leaseToken).not.toBe(oldToken);

    expect(reclaimed!.attemptCount).toBe(2);

    const oldPublisher = await markOutboxPublished(
      outbox.id,
      oldToken
    );

    expect(oldPublisher).toBe(false);

    const newPublisher = await markOutboxPublished(
      outbox.id,
      reclaimed!.leaseToken
    );

    expect(newPublisher).toBe(true);

    const updated =
      await prisma.outboxEntry.findUniqueOrThrow({
        where: { id: outbox.id },
      });

    expect(updated).toMatchObject({
      status: "PUBLISHED",
      attemptCount: 2,
      leaseToken: null,
      leaseExpiresAt: null,
    });
  });
});