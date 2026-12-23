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

      AND d."nextAttemptAt" <= statement_timestamp() - (
        ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
        * INTERVAL '1 millisecond'
      )

      AND o.status = 'PUBLISHED'

      AND o."publishedAt" <= statement_timestamp() - (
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
    const locked = await tx.$queryRaw<
      { id: string }[]
    >`
      SELECT id
      FROM "deliveries"
      WHERE id = ${candidate.deliveryId}::uuid
      FOR UPDATE
    `;

    if (locked.length === 0) {
      return false;
    }

    const eligible = await tx.$queryRaw<
      {
        dispatchNumber: number;
        now: Date;
      }[]
    >`
      SELECT
        o."dispatchNumber",
        statement_timestamp() AS now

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

      WHERE d.id = ${candidate.deliveryId}::uuid

        AND d.status IN ('PENDING', 'RETRYING')

        AND d."attemptCount" < d."maxAttempts"

        AND d."nextAttemptAt" <= statement_timestamp() - (
          ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
          * INTERVAL '1 millisecond'
        )

        AND o.id = ${candidate.outboxEntryId}::uuid

        AND o."dispatchNumber" =
          ${candidate.dispatchNumber}::integer

        AND o.status = 'PUBLISHED'

        AND o."publishedAt" <= statement_timestamp() - (
          ${DELIVERY_RECONCILIATION_GRACE_MS}::integer
          * INTERVAL '1 millisecond'
        )
    `;

    const latest = eligible[0];

    if (!latest) {
      return false;
    }

    await tx.outboxEntry.create({
      data: {
        deliveryId: candidate.deliveryId,
        dispatchNumber: latest.dispatchNumber + 1,
        status: "PENDING",
        availableAt: latest.now,
      },
    });

    return true;
  });
}