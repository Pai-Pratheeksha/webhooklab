import { setTimeout as sleep } from "node:timers/promises";

import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { db } from "./config/database.js";
import { queueRedis } from "./config/queue-redis.js";

import { deliveryQueue } from "./queues/delivery.queue.js";

import {
  OUTBOX_BATCH_SIZE,
  OUTBOX_POLL_INTERVAL_MS,
  OUTBOX_BUSY_POLL_INTERVAL_MS,
  DELIVERY_RECONCILIATION_INTERVAL_MS,
} from "./queues/queue.constants.js";

import {
  publishOutboxBatch,
} from "./modules/outbox/outbox.publisher.js";

import {
  reconcileDeliveries,
} from "./modules/deliveries/delivery-reconciliation.runner.js";

let shuttingDown = false;

let reconciliationTask: Promise<void> | null = null;

let reconciliationTimer:
  ReturnType<typeof setInterval> | undefined;

let shutdownTimer:
  ReturnType<typeof setTimeout> | undefined;

function requestShutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  if (reconciliationTimer) {
    clearInterval(reconciliationTimer);
    reconciliationTimer = undefined;
  }

  logger.info(
    { signal },
    "Publisher shutdown requested"
  );

  shutdownTimer = setTimeout(() => {
    logger.error("Publisher shutdown timed out");
    process.exit(1);
  }, 15000);

  shutdownTimer.unref();
}

process.on("SIGINT", () => requestShutdown("SIGINT"));
process.on("SIGTERM", () => requestShutdown("SIGTERM"));

async function runReconciliation(): Promise<void> {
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

function scheduleReconciliation(): void {
  if (
    shuttingDown ||
    reconciliationTask ||
    queueRedis.status !== "ready"
  ) {
    return;
  }

  reconciliationTask = runReconciliation().finally(() => {
    reconciliationTask = null;
  });
}

async function runPublisher(): Promise<void> {
  logger.info("WebhookLab outbox publisher started");

  reconciliationTimer = setInterval(
    scheduleReconciliation,
    DELIVERY_RECONCILIATION_INTERVAL_MS
  );

  try {
    while (!shuttingDown) {
      let pollDelayMs = OUTBOX_POLL_INTERVAL_MS;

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

          if (count >= OUTBOX_BATCH_SIZE) {
            pollDelayMs =
              OUTBOX_BUSY_POLL_INTERVAL_MS;
          }
        }
      } catch (error) {
        logger.error(
          { err: error },
          "Publisher iteration failed"
        );
      }

      if (!shuttingDown) {
        await sleep(pollDelayMs);
      }
    }
  } finally {
    logger.info("Closing publisher resources");

    if (reconciliationTimer) {
      clearInterval(reconciliationTimer);
      reconciliationTimer = undefined;
    }

    if (reconciliationTask) {
      await reconciliationTask;
    }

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

    if (shutdownTimer) {
      clearTimeout(shutdownTimer);
      shutdownTimer = undefined;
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