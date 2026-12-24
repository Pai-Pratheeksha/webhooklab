import { randomUUID } from "node:crypto";

import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import { prisma } from "../../src/config/prisma.js";
import { queueRedis } from "../../src/config/queue-redis.js";

import {
  deliveryQueue,
  enqueueDelivery,
  getDeliveryJobId,
} from "../../src/queues/delivery.queue.js";

import {
  findReconciliationCandidates,
  rescheduleStrandedDelivery,
} from "../../src/modules/deliveries/delivery-reconciliation.service.js";

import {
  reconcileDeliveries,
} from "../../src/modules/deliveries/delivery-reconciliation.runner.js";

import {
  publishOutboxBatch,
} from "../../src/modules/outbox/outbox.publisher.js";

import {
  claimDelivery,
} from "../../src/modules/deliveries/delivery.service.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

import { setTimeout as sleep } from "node:timers/promises";

describe("Redis queue-loss reconciliation", () => {
  let userId: string;
  let projectId: string;
  let endpointId: string;

  const jobIds = new Set<string>();

  beforeAll(async () => {
    if (queueRedis.status === "wait") {
      await queueRedis.connect();
    }

    await deliveryQueue.waitUntilReady();

    const user = await createTestUser();
    userId = user.userId;

    const project = await createTestProject(userId);
    projectId = project.id;

    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Reconciliation Test Endpoint",
        url: "https://example.com/webhook",
        encryptedSecret: "test-only-secret",
        eventTypes: ["recovery.test"],
        isActive: true,
      },
    });

    endpointId = endpoint.id;
  });

  afterAll(async () => {
    try {
      for (const jobId of jobIds) {
        const job = await deliveryQueue.getJob(jobId);

        if (job) {
          await job.remove();
        }
      }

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
    } finally {
      try {
        await deliveryQueue.close();
      } finally {
        queueRedis.disconnect();
      }
    }
  });

  it("recovers a lost Redis job without consuming an attempt", async () => {
    const past = new Date(Date.now() - 120_000);

    const event = await prisma.event.create({
      data: {
        projectId,
        type: "recovery.test",
        payload: {
          testCase: "redis-job-loss",
        },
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
        replayNumber: 0,
        attemptCount: 0,
        maxAttempts: 5,
        nextAttemptAt: past,
      },
    });

    const originalOutbox = await prisma.outboxEntry.create({
      data: {
        deliveryId: delivery.id,
        dispatchNumber: 1,
        status: "PUBLISHED",
        attemptCount: 1,
        availableAt: past,
        publishedAt: past,
      },
    });

    // Create the original Redis job.
    const originalJobId = getDeliveryJobId(
      delivery.id,
      1
    );

    jobIds.add(originalJobId);

    const originalJob = await enqueueDelivery({
      deliveryId: delivery.id,
      outboxEntryId: originalOutbox.id,
      dispatchNumber: 1,
    });

    expect(await originalJob.getState()).toBe("waiting");

    // Simulate permanent Redis job loss.
    await originalJob.remove();

    expect(
      await deliveryQueue.getJob(originalJobId)
    ).toBeUndefined();

    // PostgreSQL still believes the job was published.
    const candidates =
      await findReconciliationCandidates();

    expect(candidates).toContainEqual({
      deliveryId: delivery.id,
      outboxEntryId: originalOutbox.id,
      dispatchNumber: 1,
    });

    // Run our reconciliation mechanism.
    const recovered = await reconcileDeliveries();

    expect(recovered).toBe(1);

    const unchangedDelivery =
      await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
      });

    expect(unchangedDelivery.status).toBe("PENDING");
    expect(unchangedDelivery.attemptCount).toBe(0);

    const entries = await prisma.outboxEntry.findMany({
      where: { deliveryId: delivery.id },
      orderBy: { dispatchNumber: "asc" },
    });

    expect(entries).toHaveLength(2);

    expect(entries[0]).toMatchObject({
      dispatchNumber: 1,
      status: "PUBLISHED",
    });

    expect(entries[1]).toMatchObject({
      dispatchNumber: 2,
      status: "PENDING",
      attemptCount: 0,
    });

    // Publish the recovered dispatch.
    const recoveredJobId = getDeliveryJobId(
      delivery.id,
      2
    );

    jobIds.add(recoveredJobId);

    await publishOutboxBatch();

    const recoveredJob =
      await deliveryQueue.getJob(recoveredJobId);

    expect(recoveredJob).toBeDefined();

    expect(recoveredJob!.data).toMatchObject({
      deliveryId: delivery.id,
      dispatchNumber: 2,
      outboxEntryId: entries[1]!.id,
    });

    expect(await recoveredJob!.getState()).toBe("waiting");

    const publishedOutbox =
      await prisma.outboxEntry.findUniqueOrThrow({
        where: { id: entries[1]!.id },
      });

    expect(publishedOutbox.status).toBe("PUBLISHED");

    // A stale dispatch must not claim the delivery.
    const staleClaim = await claimDelivery(
      delivery.id,
      1,
      originalOutbox.id
    );

    expect(staleClaim).toBeNull();

    // A valid dispatch number with an incorrect outbox ID
    // must not claim the delivery.
    const invalidOutboxClaim = await claimDelivery(
    delivery.id,
    2,
    randomUUID()
    );

    expect(invalidOutboxClaim).toBeNull();

    // An older outbox ID must not match a newer dispatch.
    const mismatchedOutboxClaim = await claimDelivery(
    delivery.id,
    2,
    originalOutbox.id
    );

    expect(mismatchedOutboxClaim).toBeNull();

    const beforeValidClaim =
    await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
    });

    expect(beforeValidClaim.status).toBe("PENDING");
    expect(beforeValidClaim.attemptCount).toBe(0);

    // The recovered dispatch can claim it.
    const validClaim = await claimDelivery(
      delivery.id,
      2,
      entries[1]!.id
    );

    expect(validClaim).not.toBeNull();
    expect(validClaim!.attemptCount).toBe(1);

    // A duplicate claim must be rejected.
    const duplicateClaim = await claimDelivery(
      delivery.id,
      2,
      entries[1]!.id
    );

    expect(duplicateClaim).toBeNull();

    const attempts = await prisma.deliveryAttempt.count({
      where: { deliveryId: delivery.id },
    });

    expect(attempts).toBe(1);
  });

  it("prevents concurrent duplicate reconciliation", async () => {
    const past = new Date(Date.now() - 120_000);

    const event = await prisma.event.create({
        data: {
        projectId,
        type: "recovery.test",
        payload: {
            testCase: "concurrent-reconciliation",
        },
        requestHash: "b".repeat(64),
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
        maxAttempts: 5,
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

    const candidate = {
        deliveryId: delivery.id,
        outboxEntryId: outbox.id,
        dispatchNumber: 1,
    };

    // Simulate five concurrent recovery processes.
    const results = await Promise.all(
        Array.from({ length: 5 }, () =>
        rescheduleStrandedDelivery(candidate)
        )
    );

    // Exactly one process should recover the delivery.
    expect(results.filter(Boolean)).toHaveLength(1);

    const entries = await prisma.outboxEntry.findMany({
        where: { deliveryId: delivery.id },
        orderBy: { dispatchNumber: "asc" },
    });

    expect(entries).toHaveLength(2);

    expect(entries[1]).toMatchObject({
        dispatchNumber: 2,
        status: "PENDING",
    });

    const updated =
        await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
        });

    expect(updated.status).toBe("PENDING");
    expect(updated.attemptCount).toBe(0);

    // The original dispatch is no longer valid.
    const staleClaim = await claimDelivery(
        delivery.id,
        1,
      outbox.id
    );

    expect(staleClaim).toBeNull();
    });

    it("rejects a stale worker waiting on a reconciliation lock", async () => {
    const past = new Date(Date.now() - 120_000);

    const event = await prisma.event.create({
        data: {
        projectId,
        type: "recovery.test",
        payload: { testCase: "worker-reconciliation-race" },
        requestHash: "c".repeat(64),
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
        maxAttempts: 5,
        nextAttemptAt: past,
        },
    });

    const originalOutbox = await prisma.outboxEntry.create({
        data: {
        deliveryId: delivery.id,
        dispatchNumber: 1,
        status: "PUBLISHED",
        attemptCount: 1,
        availableAt: past,
        publishedAt: past,
        },
    });

    const workerClaims: ReturnType<typeof claimDelivery>[] = [];

    // Simulate the reconciliation transaction.
    await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
        SELECT id
        FROM "deliveries"
        WHERE id = ${delivery.id}::uuid
        FOR UPDATE
        `;

        const [{ pid }] = await tx.$queryRaw<
        { pid: number }[]
        >`SELECT pg_backend_pid() AS pid` as [{ pid: number }];

        // Start a worker claim while the delivery is locked.
        const workerClaim = claimDelivery(
        delivery.id,
        1,
        originalOutbox.id
        );

        workerClaims.push(workerClaim);

        // Prevent an unhandled rejection while the transaction runs.
        void workerClaim.catch(() => {});

        let workerBlocked = false;

        // Confirm PostgreSQL is actually blocking the worker.
        for (let i = 0; i < 40; i++) {
        const rows = await tx.$queryRaw<
            { blocked: boolean }[]
        >`
            SELECT EXISTS (
            SELECT 1
            FROM pg_stat_activity AS a
            WHERE ${pid}::integer =
                ANY(pg_blocking_pids(a.pid))
            ) AS blocked
        `;

        if (rows[0]?.blocked) {
            workerBlocked = true;
            break;
        }

        await sleep(25);
        }

        expect(workerBlocked).toBe(true);

        // Create a newer dispatch before releasing the lock.
        await tx.outboxEntry.create({
        data: {
            deliveryId: delivery.id,
            dispatchNumber: 2,
            status: "PENDING",
            availableAt: past,
        },
        });
    });

    const staleClaim = await workerClaims[0]!;

    expect(staleClaim).toBeNull();

    const updated =
        await prisma.delivery.findUniqueOrThrow({
        where: { id: delivery.id },
        });

    expect(updated.status).toBe("PENDING");
    expect(updated.attemptCount).toBe(0);
    expect(updated.leaseToken).toBeNull();

    const attempts = await prisma.deliveryAttempt.count({
        where: { deliveryId: delivery.id },
    });

    expect(attempts).toBe(0);

    const entries = await prisma.outboxEntry.findMany({
        where: { deliveryId: delivery.id },
        orderBy: { dispatchNumber: "asc" },
    });

    expect(entries).toHaveLength(2);

    // The latest dispatch should still be claimable.
    const validClaim = await claimDelivery(
        delivery.id,
        2,
        entries[1]!.id
    );

    expect(validClaim).not.toBeNull();
    expect(validClaim!.attemptCount).toBe(1);
    });
});