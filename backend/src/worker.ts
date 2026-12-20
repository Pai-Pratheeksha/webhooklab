
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { db } from "./config/database.js";
import { workerRedis } from "./config/worker-redis.js";

import { deliveryWorker } from "./workers/delivery.worker.js";

import {
  recoverExpiredDeliveries,
} from "./modules/deliveries/delivery.service.js";

import {
  DELIVERY_RECOVERY_INTERVAL_MS,
  DELIVERY_RECOVERY_BATCH_SIZE,
} from "./queues/queue.constants.js";

let shuttingDown = false;

let recoveryTask: Promise<void> | null = null;

let recoveryTimer: ReturnType<typeof setInterval>;

async function recoverDeliveries(): Promise<void> {
  try {
    const recovered = await recoverExpiredDeliveries(
      DELIVERY_RECOVERY_BATCH_SIZE
    );

    if (recovered > 0) {
      logger.info(
        { recovered },
        "Expired deliveries recovered"
      );
    }
  } catch (error) {
    logger.error(
      { err: error },
      "Delivery recovery failed"
    );
  }
}

function scheduleRecovery(): void {
  if (shuttingDown || recoveryTask) {
    return;
  }

  recoveryTask = recoverDeliveries().finally(() => {
    recoveryTask = null;
  });
}

async function shutdown(
  signal: string,
  exitCode = 0
): Promise<void> {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  logger.info({ signal }, "Worker shutdown requested");

  clearInterval(recoveryTimer);

  const forceExit = setTimeout(() => {
    logger.error("Worker shutdown timed out");
    process.exit(1);
  }, 20000);

  forceExit.unref();

  try {
    await deliveryWorker.close();

    await recoveryTask;

    workerRedis.disconnect();

    await prisma.$disconnect();

    await db.end();

    logger.info("Worker shut down gracefully");

    process.exit(exitCode);
  } catch (error) {
    logger.error(
      { err: error },
      "Worker shutdown failed"
    );

    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

async function main(): Promise<void> {
  await deliveryWorker.waitUntilReady();

  if (shuttingDown) {
    return;
  }

  logger.info("WebhookLab delivery worker started");

  scheduleRecovery();

  recoveryTimer = setInterval(
    scheduleRecovery,
    DELIVERY_RECOVERY_INTERVAL_MS
  );

  await deliveryWorker.run();
}

main().catch((error) => {
  logger.error(
    { err: error },
    "Delivery worker failed"
  );

  void shutdown("WORKER_FAILURE", 1);
});
