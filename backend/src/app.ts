import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";

import { logger } from "./config/logger.js";
import { checkDatabaseHealth } from "./config/database.js";
import { checkRedisHealth } from "./config/redis.js";

const app = express();

app.disable("x-powered-by");

app.use(
  pinoHttp({
    logger,

    genReqId: (_req, res) => {
      const requestId = randomUUID();

      res.setHeader("X-Request-ID", requestId);

      return requestId;
    }
  })
);

app.use(express.json({ limit: "256kb" }));

app.get("/health/live", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "webhooklab-api",
    timestamp: new Date().toISOString()
  });
});

app.get("/health/ready", async (_req, res) => {
  const [databaseHealthy, redisHealthy] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth()
  ]);

  const ready = databaseHealthy && redisHealthy;

  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",

    checks: {
      postgres: databaseHealthy ? "up" : "down",
      redis: redisHealthy ? "up" : "down"
    },

    timestamp: new Date().toISOString()
  });
});

export default app;