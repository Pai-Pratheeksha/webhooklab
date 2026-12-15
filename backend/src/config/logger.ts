import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.LOG_LEVEL,

  base: {
    service: "webhooklab-api",
    environment: env.NODE_ENV
  },

  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['x-api-key']",
      "res.headers['set-cookie']"
    ],
    censor: "[REDACTED]"
  }
});