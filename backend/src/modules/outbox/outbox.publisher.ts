
import { logger } from "../../config/logger.js";

import {
  enqueueDelivery,
} from "../../queues/delivery.queue.js";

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

  const results = await Promise.allSettled(
    entries.map((entry) => publishEntry(entry))
  );

  for (const result of results) {
    if (result.status === "rejected") {
      logger.error(
        "Outbox entry processing failed; lease recovery will retry"
      );
    }
  }

  return entries.length;
}
