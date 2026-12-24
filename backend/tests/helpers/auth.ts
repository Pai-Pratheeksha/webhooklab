import { randomUUID } from "node:crypto";

import { prisma } from "../../src/config/prisma.js";
import { hashPassword } from "../../src/utils/password.js";
import { generateAccessToken } from "../../src/utils/jwt.js";

import {
  createAuthSession,
} from "../../src/modules/auth/auth-session.service.js";

export async function createTestUser() {
  const user = await prisma.user.create({
    data: {
      name: "Integration Test User",
      email: `${randomUUID()}@webhooklab.test`,
      passwordHash: await hashPassword(
        "TestPassword@123"
      ),
    },
  });

  const session = await createAuthSession(user.id);

  return {
    userId: user.id,

    token: generateAccessToken(
      user.id,
      session.sessionId
    ),
  };
}

export async function createTestProject(
  userId: string
) {
  return prisma.project.create({
    data: {
      ownerId: userId,
      name: "Integration Test Project",
      description: "Created by automated tests",
    },
  });
}