import { logger } from "../../config/logger.js";
import { queueRedis } from "../../config/queue-redis.js";

import {
  deliveryQueue,
  getDeliveryJobId,
} from "../../queues/delivery.queue.js";

import {
  DELIVERY_RECONCILIATION_BATCH_SIZE,
} from "../../queues/queue.constants.js";

import {
  findReconciliationCandidates,
  rescheduleStrandedDelivery,
} from "./delivery-reconciliation.service.js";

let reconciliationCursor: string | null = null;

export async function reconcileDeliveries(): Promise<number> {
  if (queueRedis.status !== "ready") {
    return 0;
  }

  const candidates = await findReconciliationCandidates(
    DELIVERY_RECONCILIATION_BATCH_SIZE,
    reconciliationCursor
  );

  if (candidates.length === 0) {
    reconciliationCursor = null;
    return 0;
  }

  let recovered = 0;

  for (const candidate of candidates) {
    if (queueRedis.status !== "ready") {
      break;
    }

    try {
      const jobId = getDeliveryJobId(
        candidate.deliveryId,
        candidate.dispatchNumber
      );

      const job = await deliveryQueue.getJob(jobId);

      const state = job
        ? await job.getState()
        : "missing";

      const requiresRecovery =
        state === "missing" ||
        state === "unknown" ||
        state === "completed" ||
        state === "failed";

      if (
        requiresRecovery &&
        queueRedis.status === "ready"
      ) {
        const rescheduled =
          await rescheduleStrandedDelivery(candidate);

        if (rescheduled) {
          recovered++;

          logger.warn(
            {
              deliveryId: candidate.deliveryId,
              previousDispatchNumber:
                candidate.dispatchNumber,
              newDispatchNumber:
                candidate.dispatchNumber + 1,
              previousJobState: state,
            },
            "Stranded delivery rescheduled"
          );
        }
      }

      reconciliationCursor = candidate.deliveryId;
    } catch (error) {
      logger.error(
        {
          deliveryId: candidate.deliveryId,
          errorName:
            error instanceof Error
              ? error.name
              : "UnknownError",
        },
        "Delivery reconciliation check failed"
      );

      // Never treat a Redis error as a missing job.
      if (queueRedis.status !== "ready") {
        break;
      }

      // Revisit failed candidates during the next full scan.
      reconciliationCursor = candidate.deliveryId;

      continue;
    }
  }

  return recovered;
}