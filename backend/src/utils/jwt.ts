import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "./app-error.js";

const ISSUER = "webhooklab";
const AUDIENCE = "webhooklab-dashboard";

const secret = Buffer.from(env.JWT_SECRET, "hex");

const accessTokenSchema = z.object({
  sub: z.uuid(),
  sid: z.uuid(),
  exp: z.number(),
});

export interface AccessTokenPayload {
  userId: string;
  sessionId: string;
}

export function generateAccessToken(
  userId: string,
  sessionId: string
): string {
  return jwt.sign(
    {
      sid: sessionId,
    },
    secret,
    {
      algorithm: "HS256",
      subject: userId,
      issuer: ISSUER,
      audience: AUDIENCE,
      expiresIn: env.JWT_EXPIRES_IN_SECONDS,
    }
  );
}

function verifyToken(
  token: string,
  ignoreExpiration: boolean
): AccessTokenPayload {
  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      ignoreExpiration,
    });

    const parsed = accessTokenSchema.parse(payload);

    return {
      userId: parsed.sub,
      sessionId: parsed.sid,
    };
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

export function verifyAccessToken(
  token: string
): AccessTokenPayload {
  return verifyToken(token, false);
}

/**
 * Only for identifying a session during revocation.
 * Never use this function for authentication.
 */
export function verifyAccessTokenForRevocation(
  token: string
): AccessTokenPayload {
  return verifyToken(token, true);
}