import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,

  connectTimeout: 3000,
  commandTimeout: 3000,

  maxRetriesPerRequest: 1,

  enableOfflineQueue: false,

  retryStrategy(times) {
    return Math.min(times * 200, 3000);
  }
});

redis.on("ready", () => {
  logger.info("Redis connection ready");
});

redis.on("error", (error) => {
  logger.error(
    { err: error },
    "Redis connection error"
  );
});

export async function checkRedisHealth(): Promise<boolean> {
  try {
    if (redis.status !== "ready") {
      return false;
    }

    const response = await redis.ping();

    return response === "PONG";
  } catch {
    return false;
  }
}