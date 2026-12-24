import type { RequestHandler } from "express";

import { verifyAccessToken } from "../utils/jwt.js";
import { AppError } from "../utils/app-error.js";

import {
  isAuthSessionActive,
} from "../modules/auth/auth-session.service.js";

export const authenticate: RequestHandler = async (
  req,
  _res,
  next
) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    throw new AppError(
      401,
      "Authentication required",
      "AUTH_REQUIRED"
    );
  }

  const match = /^Bearer ([^\s]+)$/i.exec(authorization);
  const token = match?.[1];

  if (!token) {
    throw new AppError(
      401,
      "Invalid authorization header",
      "INVALID_AUTH_HEADER"
    );
  }

  const { userId, sessionId } =
    verifyAccessToken(token);

  const isActive = await isAuthSessionActive(
    sessionId,
    userId
  );

  if (!isActive) {
    throw new AppError(
      401,
      "Invalid or expired authentication session",
      "INVALID_SESSION"
    );
  }

  req.userId = userId;
  req.sessionId = sessionId;

  next();
};