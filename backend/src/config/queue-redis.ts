import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

export const queueRedis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  connectTimeout: 5000,
  commandTimeout: 5000,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,

  retryStrategy(times: number) {
    return Math.min(times * 200, 3000);
  },
});

queueRedis.on("ready", () => {
  logger.info("Queue Redis connection ready");
});

queueRedis.on("error", (error: Error) => {
  logger.error(
    { err: error },
    "Queue Redis connection error"
  );
});