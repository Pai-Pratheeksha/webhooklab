import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";

import {
  generateRefreshToken,
  hashRefreshToken,
  isValidRefreshToken,
} from "../../utils/refresh-token.js";

import type { Prisma } from "../../generated/prisma/client.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

function invalidSession(): AppError {
  return new AppError(
    401,
    "Invalid or expired authentication session",
    "INVALID_SESSION"
  );
}

export async function createAuthSession(
  userId: string,
  client: Prisma.TransactionClient = prisma
) {
  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(
    Date.now() +
      env.AUTH_SESSION_EXPIRES_IN_SECONDS * 1000
  );

  const session = await client.authSession.create({
    data: {
      userId,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt,
    },

    select: {
      id: true,
      userId: true,
      expiresAt: true,
    },
  });

  return {
    sessionId: session.id,
    userId: session.userId,
    refreshToken,
    expiresAt: session.expiresAt,
  };
}

export async function rotateAuthSession(
  refreshToken: unknown
) {
  if (!isValidRefreshToken(refreshToken)) {
    throw invalidSession();
  }

  const currentHash = hashRefreshToken(refreshToken);

  const nextRefreshToken = generateRefreshToken();

  const nextHash = hashRefreshToken(nextRefreshToken);

  return prisma.$transaction(async (tx) => {
    const session = await tx.authSession.findUnique({
      where: {
        refreshTokenHash: currentHash,
      },

      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,

        user: {
          select: userSelect,
        },
      },
    });

    const now = new Date();

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= now
    ) {
      throw invalidSession();
    }

    const updated = await tx.authSession.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: currentHash,
        revokedAt: null,

        expiresAt: {
          gt: now,
        },
      },

      data: {
        refreshTokenHash: nextHash,
        lastUsedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw invalidSession();
    }

    return {
      sessionId: session.id,
      userId: session.userId,
      user: session.user,
      refreshToken: nextRefreshToken,
      expiresAt: session.expiresAt,
    };
  });
}

export async function revokeAuthSession(
  sessionId: string,
  userId: string
): Promise<void> {
  await prisma.authSession.updateMany({
    where: {
      id: sessionId,
      userId,
      revokedAt: null,
    },

    data: {
      revokedAt: new Date(),
    },
  });
}

export async function revokeSessionByRefreshToken(
  refreshToken: unknown
): Promise<void> {
  if (!isValidRefreshToken(refreshToken)) {
    return;
  }

  await prisma.authSession.updateMany({
    where: {
      refreshTokenHash: hashRefreshToken(refreshToken),
      revokedAt: null,
    },

    data: {
      revokedAt: new Date(),
    },
  });
}

export async function isAuthSessionActive(
  sessionId: string,
  userId: string
): Promise<boolean> {
  const session = await prisma.authSession.findFirst({
    where: {
      id: sessionId,
      userId,
      revokedAt: null,

      expiresAt: {
        gt: new Date(),
      },
    },

    select: {
      id: true,
    },
  });

  return session !== null;
}

export async function refreshTokenBelongsToOtherSession(
  refreshToken: unknown,
  sessionId: string
): Promise<boolean> {
  if (!isValidRefreshToken(refreshToken)) {
    return false;
  }

  const session = await prisma.authSession.findUnique({
    where: {
      refreshTokenHash: hashRefreshToken(refreshToken),
    },

    select: {
      id: true,
    },
  });

  return session !== null && session.id !== sessionId;
}