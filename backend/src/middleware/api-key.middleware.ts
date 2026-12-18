import type { RequestHandler } from "express";

import { AppError } from "../utils/app-error.js";

import {
  authenticateApiKey,
} from "../modules/api-keys/api-key.service.js";

export const requireApiKey: RequestHandler = async (
  req,
  _res,
  next
) => {
  const rawApiKey = req.headers["x-api-key"];

  if (rawApiKey === undefined) {
    throw new AppError(
      401,
      "API key required",
      "API_KEY_REQUIRED"
    );
  }

  if (typeof rawApiKey !== "string") {
    throw new AppError(
      401,
      "Invalid API key",
      "INVALID_API_KEY"
    );
  }

  const result = await authenticateApiKey(rawApiKey);

  req.apiKeyId = result.apiKeyId;
  req.projectId = result.projectId;

  next();
};