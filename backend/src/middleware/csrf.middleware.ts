import type { RequestHandler } from "express";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

export const protectAuthCookie: RequestHandler = (
  req,
  _res,
  next
) => {
  const origin = req.get("Origin");

  if (
    origin &&
    !env.CORS_ALLOWED_ORIGINS.includes(origin)
  ) {
    throw new AppError(
      403,
      "Request origin is not allowed",
      "INVALID_ORIGIN"
    );
  }

  if (
    req.get("X-CSRF-Protection") !== "1"
  ) {
    throw new AppError(
      403,
      "CSRF protection header is required",
      "CSRF_VALIDATION_FAILED"
    );
  }

  next();
};