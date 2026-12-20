import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";

import { logger } from "./config/logger.js";
import { checkDatabaseHealth } from "./config/database.js";
import { checkRedisHealth } from "./config/redis.js";

import helmet from "helmet";
import authRoutes from "./modules/auth/auth.routes.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { AppError } from "./utils/app-error.js";
import projectRoutes from "./modules/projects/project.routes.js";
import eventRoutes from "./modules/events/event.routes.js";

const app = express();

app.disable("x-powered-by");
app.use(helmet());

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

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/projects", projectRoutes);
app.use("/api/v1/events", eventRoutes);

app.use((_req, _res, next) => {
  next(
    new AppError(404, "Route not found", "ROUTE_NOT_FOUND")
  );
});

app.use(errorHandler);

export default app;