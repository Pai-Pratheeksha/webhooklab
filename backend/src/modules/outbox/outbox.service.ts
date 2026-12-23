import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

import {
  OUTBOX_BATCH_SIZE,
  OUTBOX_LEASE_DURATION_MS,
  OUTBOX_RETRY_BASE_DELAY_MS,
  OUTBOX_RETRY_MAX_DELAY_MS,
  OUTBOX_RETRY_JITTER_RATIO,
} from "../../queues/queue.constants.js";

export interface ClaimedOutboxEntry {
  id: string;
  deliveryId: string;
  dispatchNumber: number;
  attemptCount: number;
  leaseToken: string;
  leaseExpiresAt: Date;
}

export async function claimOutboxEntries(
  batchSize: number = OUTBOX_BATCH_SIZE
): Promise<ClaimedOutboxEntry[]> {
  const leaseToken = randomUUID();

  return prisma.$queryRaw<ClaimedOutboxEntry[]>`
    WITH candidates AS (
      SELECT id
      FROM "outbox_entries"
      WHERE
        (
          status = 'PENDING'
          AND "availableAt" <= statement_timestamp()
        )
        OR
        (
          status = 'PROCESSING'
          AND "leaseExpiresAt" <= statement_timestamp()
        )
      ORDER BY "availableAt" ASC, id ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "outbox_entries" AS outbox
    SET
      status = 'PROCESSING',
      "leaseToken" = ${leaseToken}::uuid,
      "leaseExpiresAt" =
        statement_timestamp() + (
          ${OUTBOX_LEASE_DURATION_MS}::integer
          * INTERVAL '1 millisecond'
        ),
      "attemptCount" = outbox."attemptCount" + 1,
      "updatedAt" = statement_timestamp()
    FROM candidates
    WHERE outbox.id = candidates.id
    RETURNING
      outbox.id,
      outbox."deliveryId",
      outbox."dispatchNumber",
      outbox."attemptCount",
      outbox."leaseToken",
      outbox."leaseExpiresAt"
  `;
}

export async function markOutboxPublished(
  entryId: string,
  leaseToken: string
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "outbox_entries"
      WHERE id = ${entryId}::uuid
      FOR UPDATE
    `;

    if (locked.length === 0) {
      return false;
    }

    const result = await tx.$executeRaw`
      UPDATE "outbox_entries"
      SET
        status = 'PUBLISHED',
        "publishedAt" = statement_timestamp(),
        "leaseToken" = NULL,
        "leaseExpiresAt" = NULL,
        "lastError" = NULL,
        "updatedAt" = statement_timestamp()
      WHERE id = ${entryId}::uuid
        AND status = 'PROCESSING'
        AND "leaseToken" = ${leaseToken}::uuid
        AND "leaseExpiresAt" > statement_timestamp()
    `;

    return result === 1;
  });
}

export async function rescheduleOutboxEntry(
  entry: ClaimedOutboxEntry,
  errorMessage: string
): Promise<boolean> {
  const baseDelayMs = Math.min(
    OUTBOX_RETRY_BASE_DELAY_MS *
      2 ** Math.min(
        Math.max(entry.attemptCount - 1, 0),
        20
      ),
    OUTBOX_RETRY_MAX_DELAY_MS
  );

  const jitterMs = Math.floor(
    Math.random() *
      baseDelayMs *
      OUTBOX_RETRY_JITTER_RATIO
  );

  const delayMs = Math.min(
    baseDelayMs + jitterMs,
    OUTBOX_RETRY_MAX_DELAY_MS
  );

  const safeErrorMessage = errorMessage
    .replace(/\u0000/g, "\uFFFD")
    .slice(0, 1000);

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "outbox_entries"
      WHERE id = ${entry.id}::uuid
      FOR UPDATE
    `;

    if (locked.length === 0) {
      return false;
    }

    const result = await tx.$executeRaw`
      UPDATE "outbox_entries"
      SET
        status = 'PENDING',
        "availableAt" = statement_timestamp() + (
          ${delayMs}::integer
          * INTERVAL '1 millisecond'
        ),
        "leaseToken" = NULL,
        "leaseExpiresAt" = NULL,
        "lastError" = ${safeErrorMessage},
        "updatedAt" = statement_timestamp()
      WHERE id = ${entry.id}::uuid
        AND status = 'PROCESSING'
        AND "leaseToken" = ${entry.leaseToken}::uuid
        AND "leaseExpiresAt" > statement_timestamp()
    `;

    return result === 1;
  });
}