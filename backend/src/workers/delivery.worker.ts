
import { Worker } from "bullmq";

import { workerRedis } from "../config/worker-redis.js";
import { logger } from "../config/logger.js";

import {
  DELIVERY_QUEUE_NAME,
  DELIVERY_JOB_NAME,
  DELIVERY_WORKER_CONCURRENCY,
} from "../queues/queue.constants.js";

import type {
  DeliveryJobData,
} from "../queues/queue.types.js";

import {
  processDelivery,
} from "../modules/deliveries/delivery.processor.js";

export const deliveryWorker =
  new Worker<DeliveryJobData>(
    DELIVERY_QUEUE_NAME,

    async (job) => {
      if (job.name !== DELIVERY_JOB_NAME) {
        throw new Error("Unsupported delivery job");
      }

      await processDelivery(job.data);
    },

    {
      connection: workerRedis,

      concurrency: DELIVERY_WORKER_CONCURRENCY,

      autorun: false,
    }
  );

deliveryWorker.on("completed", (job) => {
  logger.info(
    { jobId: job.id },
    "Delivery job processed"
  );
});

deliveryWorker.on("failed", (job, error) => {
  logger.error(
    {
      jobId: job?.id,
      errorName: error.name,
    },
    "Delivery job failed"
  );
});

deliveryWorker.on("error", (error) => {
  logger.error(
    { err: error },
    "Delivery worker error"
  );
});

deliveryWorker.on("stalled", (jobId) => {
  logger.warn(
    { jobId },
    "Delivery job stalled"
  );
});
