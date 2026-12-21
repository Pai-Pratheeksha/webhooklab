
import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

import {
  DELIVERY_LEASE_DURATION_MS,
} from "../../queues/queue.constants.js";

import {
  DELIVERY_RETRY_BASE_DELAY_MS,
  DELIVERY_RETRY_MAX_DELAY_MS,
} from "../../queues/queue.constants.js";

export interface ClaimedDelivery {
  id: string;
  projectId: string;
  eventId: string;
  endpointId: string;
  attemptCount: number;
  maxAttempts: number;
  leaseToken: string;
  leaseExpiresAt: Date;
}

export async function claimDelivery(
  deliveryId: string,
  dispatchNumber: number
): Promise<ClaimedDelivery | null> {
  const leaseToken = randomUUID();

  return prisma.$transaction(async (tx) => {
    const deliveries = await tx.$queryRaw<ClaimedDelivery[]>`
      UPDATE "deliveries" AS d
      SET
        status = 'PROCESSING',
        "attemptCount" = d."attemptCount" + 1,
        "leaseToken" = ${leaseToken}::uuid,
        "leaseExpiresAt" = NOW() + (
          ${DELIVERY_LEASE_DURATION_MS}::integer
          * INTERVAL '1 millisecond'
        ),
        "updatedAt" = NOW()
      WHERE d.id = ${deliveryId}::uuid
        AND d.status IN ('PENDING', 'RETRYING')
        AND d."nextAttemptAt" <= NOW()
        AND d."attemptCount" < d."maxAttempts"
        AND ${dispatchNumber}::integer = (
          SELECT MAX(o."dispatchNumber")
          FROM "outbox_entries" AS o
          WHERE o."deliveryId" = d.id
        )
      RETURNING
        d.id,
        d."projectId",
        d."eventId",
        d."endpointId",
        d."attemptCount",
        d."maxAttempts",
        d."leaseToken",
        d."leaseExpiresAt"
    `;

    const delivery = deliveries[0];

    if (!delivery) {
      return null;
    }

    await tx.deliveryAttempt.create({
      data: {
        deliveryId: delivery.id,
        attemptNumber: delivery.attemptCount,
        status: "STARTED",
      },
    });

    return delivery;
  });
}


export async function getDeliveryContext(
  deliveryId: string,
  leaseToken: string
) {
  return prisma.delivery.findFirst({
    where: {
      id: deliveryId,
      status: "PROCESSING",
      leaseToken,
      leaseExpiresAt: {
        gt: new Date(),
      },
    },
    select: {
      id: true,
      projectId: true,
      replayNumber: true,
      attemptCount: true,
      maxAttempts: true,

      project: {
        select: {
          deletedAt: true,
        },
      },

      event: {
        select: {
          id: true,
          type: true,
          payload: true,
          createdAt: true,
        },
      },

      endpoint: {
        select: {
          id: true,
          url: true,
          encryptedSecret: true,
          isActive: true,
          deletedAt: true,
        },
      },
    },
  });
}


export type DeliveryOutcome =
  | "SUCCEEDED"
  | "RETRYABLE_FAILURE"
  | "PERMANENT_FAILURE"
  | "CANCELLED";

export interface DeliveryResult {
  outcome: DeliveryOutcome;
  statusCode?: number;
  responseBody?: string;
  errorMessage?: string;
  durationMs: number;
}

function calculateRetryDelay(
  attemptCount: number
): number {
  return Math.min(
    DELIVERY_RETRY_BASE_DELAY_MS *
      2 ** Math.min(attemptCount - 1, 20),
    DELIVERY_RETRY_MAX_DELAY_MS
  );
}


export async function completeDelivery(
  delivery: ClaimedDelivery,
  result: DeliveryResult
): Promise<boolean> {
  const now = new Date();

  const succeeded =
    result.outcome === "SUCCEEDED";

  const shouldRetry =
    result.outcome === "RETRYABLE_FAILURE" &&
    delivery.attemptCount < delivery.maxAttempts;

  const status = succeeded
    ? "SUCCEEDED"
    : result.outcome === "CANCELLED"
      ? "CANCELLED"
      : shouldRetry
        ? "RETRYING"
        : result.outcome === "RETRYABLE_FAILURE"
          ? "DEAD_LETTER"
          : "FAILED";

  const nextAttemptAt = shouldRetry
    ? new Date(
        now.getTime() +
          calculateRetryDelay(delivery.attemptCount)
      )
    : null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.delivery.updateMany({
      where: {
        id: delivery.id,
        status: "PROCESSING",
        leaseToken: delivery.leaseToken,
        leaseExpiresAt: {
          gt: now,
        },
        attemptCount: delivery.attemptCount,
      },

      data: {
        status,
        nextAttemptAt,
        leaseToken: null,
        leaseExpiresAt: null,
        deliveredAt: succeeded ? now : null,
      },
    });

    if (updated.count !== 1) {
      return false;
    }

    await tx.deliveryAttempt.update({
      where: {
        deliveryId_attemptNumber: {
          deliveryId: delivery.id,
          attemptNumber: delivery.attemptCount,
        },
      },

      data: {
        status: succeeded
          ? "SUCCEEDED"
          : result.outcome === "CANCELLED"
            ? "ABANDONED"
            : "FAILED",

        statusCode: result.statusCode ?? null,

        responseBody:
          result.responseBody
            ?.replace(/\u0000/g, "\uFFFD")
            .slice(0, 8192) ?? null,

        errorMessage:
          result.errorMessage
            ?.replace(/\u0000/g, "\uFFFD")
            .slice(0, 1000) ?? null,

        durationMs: result.durationMs,

        completedAt: now,
      },
    });

    if (shouldRetry && nextAttemptAt) {
      const latestDispatch =
        await tx.outboxEntry.aggregate({
          where: {
            deliveryId: delivery.id,
          },

          _max: {
            dispatchNumber: true,
          },
        });

      await tx.outboxEntry.create({
        data: {
          deliveryId: delivery.id,

          dispatchNumber:
            (latestDispatch._max.dispatchNumber ?? 0) + 1,

          availableAt: nextAttemptAt,

          status: "PENDING",
        },
      });
    }

    return true;
  });
}


export async function recoverExpiredDeliveries(
  batchSize: number = 25
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const deliveries = await tx.$queryRaw<
      {
        id: string;
        attemptCount: number;
        maxAttempts: number;
      }[]
    >`
      SELECT
        id,
        "attemptCount",
        "maxAttempts"
      FROM "deliveries"
      WHERE status = 'PROCESSING'
        AND "leaseExpiresAt" <= NOW()
      ORDER BY "leaseExpiresAt" ASC, id ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `;

    const now = new Date();

    for (const delivery of deliveries) {
      const shouldRetry =
        delivery.attemptCount < delivery.maxAttempts;

      const nextAttemptAt = shouldRetry
        ? new Date(
            now.getTime() +
              calculateRetryDelay(delivery.attemptCount)
          )
        : null;

      await tx.deliveryAttempt.updateMany({
        where: {
          deliveryId: delivery.id,
          attemptNumber: delivery.attemptCount,
          status: "STARTED",
        },
        data: {
          status: "ABANDONED",
          errorMessage:
            "Delivery lease expired before completion",
          completedAt: now,
        },
      });

      await tx.delivery.update({
        where: {
          id: delivery.id,
        },
        data: {
          status: shouldRetry
            ? "RETRYING"
            : "DEAD_LETTER",

          leaseToken: null,
          leaseExpiresAt: null,
          nextAttemptAt,
        },
      });

      if (shouldRetry && nextAttemptAt) {
        const latestDispatch =
          await tx.outboxEntry.aggregate({
            where: {
              deliveryId: delivery.id,
            },
            _max: {
              dispatchNumber: true,
            },
          });

        await tx.outboxEntry.create({
          data: {
            deliveryId: delivery.id,
            dispatchNumber:
              (latestDispatch._max.dispatchNumber ?? 0) + 1,
            availableAt: nextAttemptAt,
            status: "PENDING",
          },
        });
      }
    }

    return deliveries.length;
  });
}
