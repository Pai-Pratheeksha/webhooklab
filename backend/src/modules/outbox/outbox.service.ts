
import { randomUUID } from "node:crypto";

import { prisma } from "../../config/prisma.js";

import {
  OUTBOX_BATCH_SIZE,
  OUTBOX_LEASE_DURATION_MS,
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
          AND "availableAt" <= NOW()
        )
        OR
        (
          status = 'PROCESSING'
          AND "leaseExpiresAt" <= NOW()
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
        NOW() + (
          ${OUTBOX_LEASE_DURATION_MS}::integer
          * INTERVAL '1 millisecond'
        ),
      "attemptCount" = outbox."attemptCount" + 1,
      "updatedAt" = NOW()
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
  const result = await prisma.outboxEntry.updateMany({
    where: {
      id: entryId,
      status: "PROCESSING",
      leaseToken,
      leaseExpiresAt: {
        gt: new Date(),
      },
    },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date(),
      leaseToken: null,
      leaseExpiresAt: null,
      lastError: null,
    },
  });

  return result.count === 1;
}

export async function rescheduleOutboxEntry(
  entry: ClaimedOutboxEntry,
  errorMessage: string
): Promise<boolean> {
  const baseDelayMs = Math.min(
  1000 * 2 ** Math.min(entry.attemptCount - 1, 6),
  60000
);

const jitterMs = Math.floor(
    Math.random() * baseDelayMs * 0.2
  );

  const delayMs = Math.min(
    baseDelayMs + jitterMs,
    60000
  );

  const result = await prisma.outboxEntry.updateMany({
    where: {
      id: entry.id,
      status: "PROCESSING",
      leaseToken: entry.leaseToken,
      leaseExpiresAt: {
        gt: new Date(),
      },
    },
    data: {
      status: "PENDING",
      availableAt: new Date(Date.now() + delayMs),
      leaseToken: null,
      leaseExpiresAt: null,
      lastError: errorMessage.slice(0, 1000),
    },
  });

  return result.count === 1;
}
