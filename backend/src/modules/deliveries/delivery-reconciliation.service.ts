import { prisma } from "../../config/prisma.js";

import {
  DELIVERY_RECONCILIATION_BATCH_SIZE,
  DELIVERY_RECONCILIATION_GRACE_MS,
} from "../../queues/queue.constants.js";

export interface ReconciliationCandidate {
  deliveryId: string;
  outboxEntryId: string;
  dispatchNumber: number;
}

export async function findReconciliationCandidates(
  batchSize: number = DELIVERY_RECONCILIATION_BATCH_SIZE,
  afterId: string | null = null
): Promise<ReconciliationCandidate[]> {
  return prisma.$queryRaw<ReconciliationCandidate[]>`
    SELECT
      d.id AS "deliveryId",
      o.id AS "outboxEntryId",
      o."dispatchNumber"
    FROM "deliveries" AS d

    JOIN LATERAL (
      SELECT
        id,
        status,
        "dispatchNumber",
        "publishedAt"
      FROM "outbox_entries"
      WHERE "deliveryId" = d.id
      ORDER BY "dispatchNumber" DESC
      LIMIT 1
    ) AS o ON TRUE

    WHERE d.status IN ('PENDING', 'RETRYING')

      AND d."attemptCount" < d."maxAttempts"

      AND d."nextAttemptAt" <= NOW() - (
        ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
        * INTERVAL '1 millisecond'
      )

      AND o.status = 'PUBLISHED'

      AND o."publishedAt" <= NOW() - (
        ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
        * INTERVAL '1 millisecond'
      )

      AND (
        ${afterId}::uuid IS NULL
        OR d.id > ${afterId}::uuid
      )

    ORDER BY d.id ASC

    LIMIT ${batchSize}
  `;
}

export async function rescheduleStrandedDelivery(
  candidate: ReconciliationCandidate
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    // Lock the delivery before revalidating its state.
    const deliveries = await tx.$queryRaw<
      { id: string }[]
    >`
      SELECT id
      FROM "deliveries"
      WHERE id = ${candidate.deliveryId}::uuid

        AND status IN ('PENDING', 'RETRYING')

        AND "attemptCount" < "maxAttempts"

        AND "nextAttemptAt" <= NOW() - (
          ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
          * INTERVAL '1 millisecond'
        )

      FOR UPDATE
    `;

    if (deliveries.length === 0) {
      return false;
    }

    // Another process may have already recovered it.
    const latestOutbox = await tx.outboxEntry.findFirst({
      where: {
        deliveryId: candidate.deliveryId,
      },

      orderBy: {
        dispatchNumber: "desc",
      },

      select: {
        id: true,
        status: true,
        dispatchNumber: true,
        publishedAt: true,
      },
    });

    if (
      !latestOutbox ||
      latestOutbox.id !== candidate.outboxEntryId ||
      latestOutbox.status !== "PUBLISHED" ||
      latestOutbox.dispatchNumber !==
        candidate.dispatchNumber ||
      !latestOutbox.publishedAt ||
      latestOutbox.publishedAt.getTime() >
        Date.now() - DELIVERY_RECONCILIATION_GRACE_MS
    ) {
      return false;
    }

    // Schedule a new dispatch without consuming an attempt.
    await tx.outboxEntry.create({
      data: {
        deliveryId: candidate.deliveryId,

        dispatchNumber:
          latestOutbox.dispatchNumber + 1,

        status: "PENDING",

        availableAt: new Date(),
      },
    });

    return true;
  });
}