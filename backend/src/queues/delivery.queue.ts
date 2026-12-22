import { Queue } from "bullmq";

import { queueRedis } from "../config/queue-redis.js";
import { logger } from "../config/logger.js";

import {
  DELIVERY_QUEUE_NAME,
  DELIVERY_JOB_NAME,
} from "./queue.constants.js";

import type { DeliveryJobData } from "./queue.types.js";

export const deliveryQueue = new Queue<DeliveryJobData>(
  DELIVERY_QUEUE_NAME,
  {
    connection: queueRedis,

    defaultJobOptions: {
      attempts: 1,

      removeOnComplete: {
        age: 86400,
        count: 10000,
      },

      removeOnFail: {
        age: 604800,
        count: 10000,
      },
    },
  }
);

deliveryQueue.on("error", (error) => {
  logger.error(
    { err: error },
    "Delivery queue error"
  );
});

export function getDeliveryJobId(
  deliveryId: string,
  dispatchNumber: number
): string {
  return `${deliveryId}-${dispatchNumber}`;
}

export async function enqueueDelivery(
  data: DeliveryJobData
) {
  const jobId = getDeliveryJobId(
    data.deliveryId,
    data.dispatchNumber
  );

  return deliveryQueue.add(
    DELIVERY_JOB_NAME,
    data,
    { jobId }
  );
}