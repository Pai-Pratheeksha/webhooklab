import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./app-error.js";

const ISSUER = "webhooklab";
const AUDIENCE = "webhooklab-dashboard";

const secret = Buffer.from(env.JWT_SECRET, "hex");

export function generateAccessToken(userId: string): string {
  return jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: userId,
    issuer: ISSUER,
    audience: AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN_SECONDS,
  });
}

export function verifyAccessToken(token: string): string {
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.exp !== "number"
    ) {
      throw new Error("Invalid token payload");
    }

    return payload.sub;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(
        401,
        "Access token has expired",
        "TOKEN_EXPIRED"
      );
    }

    throw new AppError(
      401,
      "Invalid access token",
      "INVALID_TOKEN"
    );
  }
}