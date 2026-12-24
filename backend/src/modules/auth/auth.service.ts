import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { generateAccessToken } from "../../utils/jwt.js";
import { AppError } from "../../utils/app-error.js";

import {
  hashPassword,
  verifyPassword,
} from "../../utils/password.js";

import {
  createAuthSession,
  rotateAuthSession,
} from "./auth-session.service.js";

import type {
  RegisterInput,
  LoginInput,
} from "./auth.schema.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

type AuthUser = Prisma.UserGetPayload<{
  select: typeof userSelect;
}>;

async function establishSession(
  user: AuthUser,
  client: Prisma.TransactionClient = prisma
) {
  const session = await createAuthSession(
    user.id,
    client
  );

  return {
    user,
    accessToken: generateAccessToken(
      user.id,
      session.sessionId
    ),
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
  };
}

export async function registerUser(
  input: RegisterInput
) {
  const passwordHash = await hashPassword(
    input.password
  );

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
        },

        select: userSelect,
      });

      return establishSession(user, tx);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "An account with this email already exists",
        "EMAIL_ALREADY_EXISTS"
      );
    }

    throw error;
  }
}

const dummyHashPromise = hashPassword(
  "webhooklab-dummy-password"
);

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: {
      email: input.email,
    },

    select: {
      ...userSelect,
      passwordHash: true,
    },
  });

  const passwordHash =
    user?.passwordHash ?? (await dummyHashPromise);

  const isValid = await verifyPassword(
    input.password,
    passwordHash
  );

  if (!user || !isValid) {
    throw new AppError(
      401,
      "Invalid email or password",
      "INVALID_CREDENTIALS"
    );
  }

  return establishSession({
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  });
}

export async function refreshUserSession(
  refreshToken: unknown
) {
  const session = await rotateAuthSession(
    refreshToken
  );

  return {
    user: session.user,

    accessToken: generateAccessToken(
      session.userId,
      session.sessionId
    ),

    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
  };
}

export async function getCurrentUser(
  userId: string
) {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },

    select: userSelect,
  });

  if (!user) {
    throw new AppError(
      401,
      "User account no longer exists",
      "INVALID_SESSION"
    );
  }

  return user;
}