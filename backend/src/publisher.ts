import { setTimeout as sleep } from "node:timers/promises";

import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { db } from "./config/database.js";
import { queueRedis } from "./config/queue-redis.js";

import { deliveryQueue } from "./queues/delivery.queue.js";

import {
  OUTBOX_POLL_INTERVAL_MS,
  DELIVERY_RECONCILIATION_INTERVAL_MS,
} from "./queues/queue.constants.js";

import {
  publishOutboxBatch,
} from "./modules/outbox/outbox.publisher.js";

import {
  reconcileDeliveries,
} from "./modules/deliveries/delivery-reconciliation.runner.js";

let shuttingDown = false;

let lastReconciliationAt = 0;

function requestShutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info(
    { signal },
    "Publisher shutdown requested"
  );

  const timeout = setTimeout(() => {
    logger.error("Publisher shutdown timed out");
    process.exit(1);
  }, 15000);

  timeout.unref();
}

process.on("SIGINT", () => requestShutdown("SIGINT"));
process.on("SIGTERM", () => requestShutdown("SIGTERM"));

async function runReconciliation(): Promise<void> {
  const now = Date.now();

  if (
    now - lastReconciliationAt <
    DELIVERY_RECONCILIATION_INTERVAL_MS
  ) {
    return;
  }

  lastReconciliationAt = now;

  try {
    const recovered = await reconcileDeliveries();

    if (recovered > 0) {
      logger.info(
        { recovered },
        "Delivery reconciliation completed"
      );
    }
  } catch (error) {
    logger.error(
      { err: error },
      "Delivery reconciliation failed"
    );
  }
}

async function runPublisher(): Promise<void> {
  logger.info("WebhookLab outbox publisher started");

  try {
    while (!shuttingDown) {
      try {
        if (queueRedis.status === "wait") {
          await queueRedis.connect();
        }

        if (
          !shuttingDown &&
          queueRedis.status === "ready"
        ) {
          const count = await publishOutboxBatch();

          if (count > 0) {
            logger.info(
              { count },
              "Outbox batch processed"
            );
          }

          if (!shuttingDown) {
            await runReconciliation();
          }
        }
      } catch (error) {
        logger.error(
          { err: error },
          "Publisher iteration failed"
        );
      }

      if (!shuttingDown) {
        await sleep(OUTBOX_POLL_INTERVAL_MS);
      }
    }
  } finally {
    logger.info("Closing publisher resources");

    try {
      await deliveryQueue.close();
    } finally {
      queueRedis.disconnect();

      try {
        await prisma.$disconnect();
      } finally {
        await db.end();
      }
    }

    logger.info("Publisher stopped gracefully");
  }
}

runPublisher().catch((error) => {
  logger.error(
    { err: error },
    "Fatal publisher error"
  );

  process.exit(1);
});