import type { Request, Response } from "express";

import {
  registerSchema,
  loginSchema,
} from "./auth.schema.js";

import {
  registerUser,
  loginUser,
  getCurrentUser,
  refreshUserSession,
} from "./auth.service.js";

import {
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  clearRefreshCookie,
} from "./auth-cookie.js";

import {
  revokeAuthSession,
  revokeSessionByRefreshToken,
  refreshTokenBelongsToOtherSession,
} from "./auth-session.service.js";

import {
  verifyAccessTokenForRevocation,
} from "../../utils/jwt.js";

import { AppError } from "../../utils/app-error.js";

export async function register(
  req: Request,
  res: Response
): Promise<void> {
  const input = registerSchema.parse(req.body);

  const result = await registerUser(input);

  setRefreshCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.set("Cache-Control", "no-store");

  res.status(201).json({
    success: true,
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
}

export async function login(
  req: Request,
  res: Response
): Promise<void> {
  const input = loginSchema.parse(req.body);

  const result = await loginUser(input);

  setRefreshCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
}

export async function refresh(
  req: Request,
  res: Response
): Promise<void> {
  const refreshToken: unknown =
    req.cookies?.[REFRESH_COOKIE_NAME];

  const result = await refreshUserSession(
    refreshToken
  );

  setRefreshCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
}

export async function logout(
  req: Request,
  res: Response
): Promise<void> {
  const refreshToken: unknown =
    req.cookies?.[REFRESH_COOKIE_NAME];

  const authorization = req.headers.authorization;

  const accessToken = authorization
    ? /^Bearer ([^\s]+)$/i.exec(authorization)?.[1]
    : undefined;

  let identity:
    | ReturnType<typeof verifyAccessTokenForRevocation>
    | undefined;

  if (accessToken) {
    try {
      identity =
        verifyAccessTokenForRevocation(accessToken);
    } catch (error) {
      if (
        !(error instanceof AppError) ||
        error.statusCode !== 401
      ) {
        throw error;
      }
    }
  }

  if (identity) {
    await revokeAuthSession(
      identity.sessionId,
      identity.userId
    );

    // Do not clear a cookie belonging to another session.
    const cookieMatchesOtherSession =
      await refreshTokenBelongsToOtherSession(
        refreshToken,
        identity.sessionId
      );

    if (cookieMatchesOtherSession) {
      res.set("Cache-Control", "no-store");
      res.status(204).send();
      return;
    }
  } else {
    await revokeSessionByRefreshToken(refreshToken);
  }

  clearRefreshCookie(res);

  res.set("Cache-Control", "no-store");

  res.status(204).send();
}

export async function getMe(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.userId) {
    throw new AppError(
      401,
      "Authentication required",
      "AUTH_REQUIRED"
    );
  }

  const user = await getCurrentUser(req.userId);

  res.set("Cache-Control", "no-store");

  res.status(200).json({
    success: true,
    data: {
      user,
    },
  });
}