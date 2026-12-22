import pino from "pino";

import { env } from "./env.js";

export const logger = pino({
  level: env.LOG_LEVEL,

  base: {
    service: "webhooklab",
    environment: env.NODE_ENV,
    pid: process.pid,
  },

  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['x-api-key']",
      "req.headers['x-webhook-signature']",

      "res.headers['set-cookie']",

      "req.body.password",
      "req.body.token",
      "req.body.secret",
      "req.body.apiKey",

      "password",
      "passwordHash",
      "token",
      "accessToken",
      "refreshToken",
      "apiKey",
      "keyHash",
      "secret",
      "signingSecret",
      "encryptedSecret",
      "leaseToken",

      "*.password",
      "*.passwordHash",
      "*.token",
      "*.apiKey",
      "*.secret",
      "*.encryptedSecret",
    ],

    censor: "[REDACTED]",
  },
});