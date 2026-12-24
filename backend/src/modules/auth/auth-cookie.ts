import type { CookieOptions, Response } from "express";
import { env } from "../../config/env.js";

export const REFRESH_COOKIE_NAME = "webhooklab_refresh";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
};

export function setRefreshCookie(
  res: Response,
  refreshToken: string,
  expiresAt: Date
): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...cookieOptions,
    expires: expiresAt,
  });
}

export function clearRefreshCookie(
  res: Response
): void {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    cookieOptions
  );
}