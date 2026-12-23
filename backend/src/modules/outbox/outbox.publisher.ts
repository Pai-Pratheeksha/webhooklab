import { logger } from "../../config/logger.js";

import {
  enqueueDelivery,
} from "../../queues/delivery.queue.js";

import {
  OUTBOX_PUBLISH_CONCURRENCY,
} from "../../queues/queue.constants.js";

import {
  claimOutboxEntries,
  markOutboxPublished,
  rescheduleOutboxEntry,
  type ClaimedOutboxEntry,
} from "./outbox.service.js";

async function publishEntry(
  entry: ClaimedOutboxEntry
): Promise<void> {
  try {
    const job = await enqueueDelivery({
      deliveryId: entry.deliveryId,
      outboxEntryId: entry.id,
      dispatchNumber: entry.dispatchNumber,
    });

    const updated = await markOutboxPublished(
      entry.id,
      entry.leaseToken
    );

    if (!updated) {
      logger.warn(
        { outboxEntryId: entry.id },
        "Outbox claim is no longer owned"
      );

      return;
    }

    logger.info(
      {
        outboxEntryId: entry.id,
        deliveryId: entry.deliveryId,
        jobId: job.id,
      },
      "Outbox entry published"
    );
  } catch (error) {
    const errorMessage = "Outbox publishing failed";

    const rescheduled = await rescheduleOutboxEntry(
      entry,
      errorMessage
    );

    logger.error(
      {
        outboxEntryId: entry.id,
        deliveryId: entry.deliveryId,
        attemptCount: entry.attemptCount,
        errorName:
          error instanceof Error
            ? error.name
            : "UnknownError",
        rescheduled,
      },
      errorMessage
    );
  }
}

export async function publishOutboxBatch(): Promise<number> {
  const entries = await claimOutboxEntries();

  if (entries.length === 0) {
    return 0;
  }

  logger.info(
    { count: entries.length },
    "Outbox entries claimed"
  );

  let nextIndex = 0;

  async function publishNext(): Promise<void> {
    while (nextIndex < entries.length) {
      const entry = entries[nextIndex++];

      if (!entry) {
        return;
      }

      try {
        await publishEntry(entry);
      } catch (error) {
        logger.error(
          {
            outboxEntryId: entry.id,
            deliveryId: entry.deliveryId,
            errorName:
              error instanceof Error
                ? error.name
                : "UnknownError",
          },
          "Outbox entry processing failed; lease recovery will retry"
        );
      }
    }
  }

  const concurrency = Math.min(
    OUTBOX_PUBLISH_CONCURRENCY,
    entries.length
  );

  await Promise.all(
    Array.from(
      { length: concurrency },
      () => publishNext()
    )
  );

  return entries.length;
}