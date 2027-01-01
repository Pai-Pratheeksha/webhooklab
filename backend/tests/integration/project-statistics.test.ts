import { randomUUID } from "node:crypto";

import {
  beforeAll,
  afterAll,
  describe,
  it,
  expect,
} from "vitest";

import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

describe("Project Statistics API", () => {
  let userId: string;
  let otherUserId: string;

  let token: string;
  let otherToken: string;

  let projectId: string;
  let emptyProjectId: string;
  let deletedProjectId: string;
  let otherProjectId: string;

  const userIds: string[] = [];
  const projectIds: string[] = [];

  const statisticsUrl = (id: string) =>
    `/api/v1/projects/${id}/statistics`;

  const getStatistics = (id: string) =>
    request(app)
      .get(statisticsUrl(id))
      .set("Authorization", `Bearer ${token}`);

  async function createProjectFixture(ownerId: string) {
    const project = await createTestProject(ownerId);

    projectIds.push(project.id);

    return project.id;
  }

  async function createEventFixture(id: string) {
    return prisma.event.create({
      data: {
        projectId: id,
        type: "order.created",
        payload: {
          orderId: randomUUID(),
          amount: 1000,
        },
        requestHash: "a".repeat(64),
        idempotencyKey: randomUUID(),
      },
    });
  }

  beforeAll(async () => {
    const user = await createTestUser();

    userId = user.userId;
    token = user.token;

    userIds.push(userId);

    const otherUser = await createTestUser();

    otherUserId = otherUser.userId;
    otherToken = otherUser.token;

    userIds.push(otherUserId);

    projectId = await createProjectFixture(userId);

    emptyProjectId =
      await createProjectFixture(userId);

    deletedProjectId =
      await createProjectFixture(userId);

    otherProjectId =
      await createProjectFixture(otherUserId);

    await prisma.project.update({
      where: {
        id: deletedProjectId,
      },
      data: {
        deletedAt: new Date(),
      },
    });

    const endpoint = await prisma.endpoint.create({
      data: {
        projectId,
        name: "Statistics Test Endpoint",
        url: "https://example.com/webhook",
        encryptedSecret: "test-placeholder",
        eventTypes: ["order.created"],
      },
    });

    const statuses = [
      "SUCCEEDED",
      "SUCCEEDED",
      "FAILED",
      "DEAD_LETTER",
      "PENDING",
      "PROCESSING",
      "RETRYING",
      "CANCELLED",
    ] as const;

    const now = new Date();

    for (const status of statuses) {
      const event = await createEventFixture(
        projectId
      );

      const attemptCount =
        status === "DEAD_LETTER"
          ? 5
          : status === "PENDING" ||
              status === "CANCELLED"
            ? 0
            : 1;

      const nextAttemptAt =
        status === "PENDING" ||
        status === "RETRYING"
          ? now
          : null;

      await prisma.delivery.create({
        data: {
          projectId,
          eventId: event.id,
          endpointId: endpoint.id,
          status,
          attemptCount,
          maxAttempts: 5,
          nextAttemptAt,

          deliveredAt:
            status === "SUCCEEDED"
              ? now
              : null,

          leaseToken:
            status === "PROCESSING"
              ? randomUUID()
              : null,

          leaseExpiresAt:
            status === "PROCESSING"
              ? new Date(now.getTime() + 60000)
              : null,
        },
      });

      // Create a successful replay for a failed delivery.
      if (status === "FAILED") {
        await prisma.delivery.create({
          data: {
            projectId,
            eventId: event.id,
            endpointId: endpoint.id,
            status: "SUCCEEDED",
            replayNumber: 1,
            attemptCount: 1,
            maxAttempts: 5,
            nextAttemptAt: null,
            deliveredAt: now,
          },
        });
      }
    }

    // Accepted event without matching deliveries.
    await createEventFixture(projectId);

    // Unrelated data belonging to another project.
    const otherEndpoint =
      await prisma.endpoint.create({
        data: {
          projectId: otherProjectId,
          name: "Other Project Endpoint",
          url: "https://example.com/other-webhook",
          encryptedSecret: "test-placeholder",
          eventTypes: ["order.created"],
        },
      });

    const otherEvent =
      await createEventFixture(otherProjectId);

    await prisma.delivery.create({
      data: {
        projectId: otherProjectId,
        eventId: otherEvent.id,
        endpointId: otherEndpoint.id,
        status: "SUCCEEDED",
        attemptCount: 1,
        nextAttemptAt: null,
        deliveredAt: now,
      },
    });
  });

  afterAll(async () => {
    await prisma.deliveryAttempt.deleteMany({
      where: {
        delivery: {
          projectId: {
            in: projectIds,
          },
        },
      },
    });

    await prisma.outboxEntry.deleteMany({
      where: {
        delivery: {
          projectId: {
            in: projectIds,
          },
        },
      },
    });

    await prisma.delivery.deleteMany({
      where: {
        projectId: {
          in: projectIds,
        },
      },
    });

    await prisma.event.deleteMany({
      where: {
        projectId: {
          in: projectIds,
        },
      },
    });

    await prisma.endpoint.deleteMany({
      where: {
        projectId: {
          in: projectIds,
        },
      },
    });

    await prisma.project.deleteMany({
      where: {
        id: {
          in: projectIds,
        },
      },
    });

    await prisma.authSession.deleteMany({
      where: {
        userId: {
          in: userIds,
        },
      },
    });

    await prisma.user.deleteMany({
      where: {
        id: {
          in: userIds,
        },
      },
    });
  });

  it("rejects unauthenticated requests", async () => {
    const res = await request(app).get(
      statisticsUrl(projectId)
    );

    expect(res.status).toBe(401);
  });

  it("rejects invalid project UUIDs", async () => {
    const res = await getStatistics(
      "invalid-project-id"
    );

    expect(res.status).toBe(400);
  });

  it("returns 404 for a nonexistent project", async () => {
    const res = await getStatistics(randomUUID());

    expect(res.status).toBe(404);

    expect(res.body.error.code).toBe(
      "PROJECT_NOT_FOUND"
    );
  });

  it("prevents cross-user statistics access", async () => {
    const res = await request(app)
      .get(statisticsUrl(projectId))
      .set(
        "Authorization",
        `Bearer ${otherToken}`
      );

    expect(res.status).toBe(404);

    expect(res.body.error.code).toBe(
      "PROJECT_NOT_FOUND"
    );
  });

  it("returns 404 for a deleted project", async () => {
    const res = await getStatistics(
      deletedProjectId
    );

    expect(res.status).toBe(404);
  });

  it("returns zero counts for an empty project", async () => {
    const res = await getStatistics(
      emptyProjectId
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const statistics =
      res.body.data.statistics;

    expect(statistics).toMatchObject({
      projectId: emptyProjectId,
      totalEvents: 0,
      totalDeliveries: 0,
      successfulDeliveries: 0,
      failedDeliveries: 0,
      inProgressDeliveries: 0,
      cancelledDeliveries: 0,
      completedDeliveries: 0,
      successRate: null,

      deliveryStatusCounts: {
        PENDING: 0,
        PROCESSING: 0,
        SUCCEEDED: 0,
        RETRYING: 0,
        FAILED: 0,
        DEAD_LETTER: 0,
        CANCELLED: 0,
      },
    });
  });

  it("counts all accepted events", async () => {
    const res = await getStatistics(projectId);

    expect(res.status).toBe(200);

    expect(
      res.body.data.statistics.totalEvents
    ).toBe(9);
  });

  it("aggregates every delivery status accurately", async () => {
    const res = await getStatistics(projectId);

    expect(res.status).toBe(200);

    const statistics =
      res.body.data.statistics;

    expect(statistics).toMatchObject({
      projectId,
      totalDeliveries: 9,
      successfulDeliveries: 3,
      failedDeliveries: 2,
      inProgressDeliveries: 3,
      cancelledDeliveries: 1,
      completedDeliveries: 5,

      deliveryStatusCounts: {
        PENDING: 1,
        PROCESSING: 1,
        SUCCEEDED: 3,
        RETRYING: 1,
        FAILED: 1,
        DEAD_LETTER: 1,
        CANCELLED: 1,
      },
    });

    expect(
      statistics.successfulDeliveries +
        statistics.failedDeliveries +
        statistics.inProgressDeliveries +
        statistics.cancelledDeliveries
    ).toBe(statistics.totalDeliveries);
  });

  it("calculates success rate using completed deliveries", async () => {
    const res = await getStatistics(projectId);

    expect(res.status).toBe(200);

    const statistics =
      res.body.data.statistics;

    expect(
      statistics.completedDeliveries
    ).toBe(5);

    expect(statistics.successRate).toBe(60);
  });

  it("counts original and replay deliveries separately", async () => {
    const res = await getStatistics(projectId);

    expect(res.status).toBe(200);

    const originalCount =
      await prisma.delivery.count({
        where: {
          projectId,
          replayNumber: 0,
        },
      });

    const replayCount =
      await prisma.delivery.count({
        where: {
          projectId,
          replayNumber: {
            gt: 0,
          },
        },
      });

    expect(originalCount).toBe(8);
    expect(replayCount).toBe(1);

    expect(
      res.body.data.statistics.totalDeliveries
    ).toBe(originalCount + replayCount);
  });

  it("isolates statistics between projects", async () => {
    const res = await request(app)
      .get(statisticsUrl(otherProjectId))
      .set(
        "Authorization",
        `Bearer ${otherToken}`
      );

    expect(res.status).toBe(200);

    expect(
      res.body.data.statistics
    ).toMatchObject({
      projectId: otherProjectId,
      totalEvents: 1,
      totalDeliveries: 1,
      successfulDeliveries: 1,
      failedDeliveries: 0,
      inProgressDeliveries: 0,
      cancelledDeliveries: 0,
      completedDeliveries: 1,
      successRate: 100,
    });

    const mainRes =
      await getStatistics(projectId);

    expect(mainRes.status).toBe(200);

    expect(
      mainRes.body.data.statistics.totalEvents
    ).toBe(9);

    expect(
      mainRes.body.data.statistics.totalDeliveries
    ).toBe(9);
  });

  it("prevents caching and returns a valid generation timestamp", async () => {
    const res = await getStatistics(projectId);

    expect(res.status).toBe(200);

    expect(
      res.headers["cache-control"]
    ).toBe("no-store");

    const generatedAt =
      res.body.data.statistics.generatedAt;

    expect(typeof generatedAt).toBe("string");

    expect(
      Number.isFinite(Date.parse(generatedAt))
    ).toBe(true);
  });
});