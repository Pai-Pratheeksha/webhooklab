import type { RequestHandler } from "express";
import { verifyAccessToken } from "../utils/jwt.js";
import { AppError } from "../utils/app-error.js";

export const authenticate: RequestHandler = (req, _res, next) => {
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

  req.userId = verifyAccessToken(token);

  next();
};