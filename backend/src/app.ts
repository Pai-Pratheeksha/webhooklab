import express from "express";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";

import helmet from "helmet";
import cors from "cors";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

import {
  checkDatabaseHealth,
} from "./config/database.js";

import {
  checkRedisHealth,
} from "./config/redis.js";

import authRoutes from "./modules/auth/auth.routes.js";
import projectRoutes from "./modules/projects/project.routes.js";
import eventRoutes from "./modules/events/event.routes.js";

import {
  errorHandler,
} from "./middleware/error.middleware.js";

import cookieParser from "cookie-parser";

import { AppError } from "./utils/app-error.js";

const app = express();

let shuttingDown = false;

export function markApiShuttingDown(): void {
  shuttingDown = true;
}

app.disable("x-powered-by");

app.use(helmet());

app.use(
  pinoHttp({
    logger,

    genReqId: (_req, res) => {
      const requestId = randomUUID();

      res.setHeader("X-Request-ID", requestId);

      return requestId;
    },

    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
          remoteAddress: req.remoteAddress,
        };
      },

      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  })
);

app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");

  next();
});

app.use(
  cors({
    origin: env.CORS_ALLOWED_ORIGINS,

    methods: [
      "GET",
      "POST",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "X-API-Key",
      "Idempotency-Key",
      "X-CSRF-Protection",
    ],

    exposedHeaders: [
      "X-Request-ID",
    ],

    credentials: true,

    maxAge: 600,

    optionsSuccessStatus: 204,
  })
);

app.get("/health/live", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "webhooklab-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health/ready", async (_req, res) => {
  if (shuttingDown) {
    res.status(503).json({
      status: "not_ready",
      reason: "shutting_down",
      timestamp: new Date().toISOString(),
    });

    return;
  }

  const [databaseHealthy, redisHealthy] =
    await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
    ]);

  const ready =
    databaseHealthy &&
    redisHealthy &&
    !shuttingDown;

  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",

    checks: {
      postgres: databaseHealthy ? "up" : "down",
      redis: redisHealthy ? "up" : "down",
    },

    timestamp: new Date().toISOString(),
  });
});

app.use((_req, _res, next) => {
  if (shuttingDown) {
    next(
      new AppError(
        503,
        "Service is shutting down",
        "SERVICE_UNAVAILABLE"
      )
    );

    return;
  }

  next();
});

app.use(express.json({ limit: "256kb" }));

app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/projects", projectRoutes);
app.use("/api/v1/events", eventRoutes);

app.use((_req, _res, next) => {
  next(
    new AppError(
      404,
      "Route not found",
      "ROUTE_NOT_FOUND"
    )
  );
});

app.use(errorHandler);

export default app;