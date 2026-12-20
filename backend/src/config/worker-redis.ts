
import { Redis } from "ioredis";

import { env } from "./env.js";
import { logger } from "./logger.js";

export const workerRedis = new Redis(env.REDIS_URL, {
  lazyConnect: true,

  connectTimeout: 5000,

  maxRetriesPerRequest: null,

  enableOfflineQueue: true,

  retryStrategy(times: number) {
    return Math.min(times * 200, 3000);
  },
});

workerRedis.on("ready", () => {
  logger.info("Worker Redis connection ready");
});

workerRedis.on("error", (error: Error) => {
  logger.error(
    { err: error },
    "Worker Redis connection error"
  );
});
