
import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

import {
  DELIVERY_LEASE_DURATION_MS,
} from "../../queues/queue.constants.js";

import {
  calculateRetryDelay,
} from "../../utils/retry-delay.js";

import type { Prisma } from "../../generated/prisma/client.js";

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
  dispatchNumber: number,
  outboxEntryId: string
): Promise<ClaimedDelivery | null> {
  const leaseToken = randomUUID();

  return prisma.$transaction(async (tx) => {
    const lockedDelivery = await tx.$queryRaw<
      { id: string }[]
    >`
      SELECT id
      FROM "deliveries"
      WHERE id = ${deliveryId}::uuid
      FOR UPDATE
    `;

    if (lockedDelivery.length === 0) {
      return null;
    }
    const deliveries = await tx.$queryRaw<ClaimedDelivery[]>`
      UPDATE "deliveries" AS d
      SET
        status = 'PROCESSING',
        "attemptCount" = d."attemptCount" + 1,
        "leaseToken" = ${leaseToken}::uuid,
        "leaseExpiresAt" = statement_timestamp() + (
          ${DELIVERY_LEASE_DURATION_MS}::integer
          * INTERVAL '1 millisecond'
        ),
        "updatedAt" = statement_timestamp()
      WHERE d.id = ${deliveryId}::uuid
        AND d.status IN ('PENDING', 'RETRYING')
        AND d."nextAttemptAt" <= statement_timestamp()
        AND d."attemptCount" < d."maxAttempts"
        AND EXISTS (
          SELECT 1
          FROM "outbox_entries" AS o
          WHERE o.id = ${outboxEntryId}::uuid
            AND o."deliveryId" = d.id
            AND o."dispatchNumber" = ${dispatchNumber}::integer
            AND o."dispatchNumber" = (
              SELECT MAX(latest."dispatchNumber")
              FROM "outbox_entries" AS latest
              WHERE latest."deliveryId" = d.id
            )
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


interface DeliveryContext {
  id: string;
  projectId: string;
  replayNumber: number;
  attemptCount: number;
  maxAttempts: number;

  project: {
    deletedAt: Date | null;
  };

  event: {
    id: string;
    type: string;
    payload: Prisma.JsonValue;
    createdAt: Date;
  };

  endpoint: {
    id: string;
    url: string;
    encryptedSecret: string;
    isActive: boolean;
    deletedAt: Date | null;
  };
}

export async function getDeliveryContext(
  deliveryId: string,
  leaseToken: string
): Promise<DeliveryContext | null> {
  const rows = await prisma.$queryRaw<
    {
      id: string;
      projectId: string;
      replayNumber: number;
      attemptCount: number;
      maxAttempts: number;
      projectDeletedAt: Date | null;
      eventId: string;
      eventType: string;
      eventPayload: Prisma.JsonValue;
      eventCreatedAt: Date;
      endpointId: string;
      endpointUrl: string;
      encryptedSecret: string;
      endpointIsActive: boolean;
      endpointDeletedAt: Date | null;
    }[]
  >`
    SELECT
      d.id,
      d."projectId",
      d."replayNumber",
      d."attemptCount",
      d."maxAttempts",

      p."deletedAt" AS "projectDeletedAt",

      e.id AS "eventId",
      e.type AS "eventType",
      e.payload AS "eventPayload",
      e."createdAt" AS "eventCreatedAt",

      ep.id AS "endpointId",
      ep.url AS "endpointUrl",
      ep."encryptedSecret",
      ep."isActive" AS "endpointIsActive",
      ep."deletedAt" AS "endpointDeletedAt"

    FROM "deliveries" AS d

    JOIN "projects" AS p
      ON p.id = d."projectId"

    JOIN "events" AS e
      ON e.id = d."eventId"
      AND e."projectId" = d."projectId"

    JOIN "endpoints" AS ep
      ON ep.id = d."endpointId"
      AND ep."projectId" = d."projectId"

    WHERE d.id = ${deliveryId}::uuid
      AND d.status = 'PROCESSING'
      AND d."leaseToken" = ${leaseToken}::uuid
      AND d."leaseExpiresAt" > statement_timestamp()
  `;

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    projectId: row.projectId,
    replayNumber: row.replayNumber,
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,

    project: {
      deletedAt: row.projectDeletedAt,
    },

    event: {
      id: row.eventId,
      type: row.eventType,
      payload: row.eventPayload,
      createdAt: row.eventCreatedAt,
    },

    endpoint: {
      id: row.endpointId,
      url: row.endpointUrl,
      encryptedSecret: row.encryptedSecret,
      isActive: row.endpointIsActive,
      deletedAt: row.endpointDeletedAt,
    },
  };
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

export async function completeDelivery(
  delivery: ClaimedDelivery,
  result: DeliveryResult
): Promise<boolean> {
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

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "deliveries"
      WHERE id = ${delivery.id}::uuid
      FOR UPDATE
    `;

    if (locked.length === 0) {
      return false;
    }

    const retryDelayMs = shouldRetry
      ? calculateRetryDelay(delivery.attemptCount)
      : 0;

    const updated = await tx.$queryRaw<
      {
        now: Date;
        nextAttemptAt: Date | null;
      }[]
    >`
      UPDATE "deliveries"
      SET
        status = ${status}::"DeliveryStatus",

        "nextAttemptAt" = CASE
          WHEN ${shouldRetry}::boolean
          THEN statement_timestamp() + (
            ${retryDelayMs}::integer
            * INTERVAL '1 millisecond'
          )
          ELSE NULL
        END,

        "leaseToken" = NULL,
        "leaseExpiresAt" = NULL,

        "deliveredAt" = CASE
          WHEN ${succeeded}::boolean
          THEN statement_timestamp()
          ELSE NULL
        END,

        "updatedAt" = statement_timestamp()

      WHERE id = ${delivery.id}::uuid
        AND status = 'PROCESSING'
        AND "leaseToken" = ${delivery.leaseToken}::uuid
        AND "leaseExpiresAt" > statement_timestamp()
        AND "attemptCount" = ${delivery.attemptCount}::integer

      RETURNING
        "updatedAt" AS now,
        "nextAttemptAt"
    `;

    const completedDelivery = updated[0];

    if (!completedDelivery) {
      return false;
    }

    const { now, nextAttemptAt } = completedDelivery;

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
        AND "leaseExpiresAt" <= statement_timestamp()
      ORDER BY "leaseExpiresAt" ASC, id ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `;

    if (deliveries.length === 0) {
      return 0;
    }

    const timestamps = await tx.$queryRaw<
      { now: Date }[]
    >`
      SELECT clock_timestamp() AS now
    `;

    const now = timestamps[0]!.now;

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
