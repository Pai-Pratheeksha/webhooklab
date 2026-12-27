
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import request from "supertest";
import app from "../../src/app.js";
import { prisma } from "../../src/config/prisma.js";

import {
  createTestUser,
  createTestProject,
} from "../helpers/auth.js";

describe("API Key Management and Credential Lifecycle", () => {
  let userId: string;
  let token: string;
  let projectId: string;
  let otherProjectId: string;

  let activeKeyId: string;
  let activeRawKey: string;

  let expiredKeyId: string;
  let expiredRawKey: string;

  let permanentKeyId: string;

  const payload = {
    type: "order.created",
    payload: {
      orderId: "API-KEY-TEST-001",
      amount: 1499,
    },
  };

  beforeAll(async () => {
    const user = await createTestUser();

    userId = user.userId;
    token = user.token;

    const project = await createTestProject(userId);
    projectId = project.id;

    const otherProject = await createTestProject(userId);
    otherProjectId = otherProject.id;
  });

  afterAll(async () => {
    const projectIds = [
      projectId,
      otherProjectId,
    ].filter(Boolean);

    if (projectIds.length > 0) {
      const where = {
        projectId: { in: projectIds },
      };

      await prisma.outboxEntry.deleteMany({
        where: {
          delivery: where,
        },
      });

      await prisma.deliveryAttempt.deleteMany({
        where: {
          delivery: where,
        },
      });

      await prisma.delivery.deleteMany({ where });

      await prisma.event.deleteMany({ where });

      await prisma.endpoint.deleteMany({ where });

      await prisma.apiKey.deleteMany({ where });

      await prisma.project.deleteMany({
        where: {
          id: { in: projectIds },
        },
      });
    }

    if (userId) {
      await prisma.authSession.deleteMany({
        where: { userId },
      });

      await prisma.user.deleteMany({
        where: { id: userId },
      });
    }
  });

  function createKey(
    name: string,
    targetProjectId = projectId,
    expiresAt?: string
  ) {
    return request(app)
      .post(`/api/v1/projects/${targetProjectId}/api-keys`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name,
        ...(expiresAt ? { expiresAt } : {}),
      });
  }

  function listKeys(
    page = 1,
    limit = 10,
    targetProjectId = projectId
  ) {
    return request(app)
      .get(`/api/v1/projects/${targetProjectId}/api-keys`)
      .set("Authorization", `Bearer ${token}`)
      .query({ page, limit });
  }

  function revokeKey(keyId: string) {
    return request(app)
      .delete(`/api/v1/projects/${projectId}/api-keys/${keyId}`)
      .set("Authorization", `Bearer ${token}`);
  }

  function sendEvent(rawApiKey: string) {
    return request(app)
      .post("/api/v1/events")
      .set("X-API-Key", rawApiKey)
      .send(payload);
  }

  async function expectRejectedCredential(
    rawApiKey: string
  ) {
    const before = await prisma.event.count({
      where: { projectId },
    });

    const response = await sendEvent(rawApiKey);

    expect(response.status).toBe(401);

    expect(response.body.error.code)
      .toBe("INVALID_API_KEY");

    expect(JSON.stringify(response.body))
      .not.toContain(rawApiKey);

    const after = await prisma.event.count({
      where: { projectId },
    });

    expect(after).toBe(before);
  }

  it("returns zero statistics for an empty project", async () => {
    const response = await listKeys();

    expect(response.status).toBe(200);

    expect(response.body.data.keys).toEqual([]);

    expect(response.body.data.statistics).toEqual({
      total: 0,
      active: 0,
      expired: 0,
      revoked: 0,
    });

    expect(response.body.data.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
  });

  it("counts a newly created key as active", async () => {
    const response = await createKey("Active Test Key");

    expect(response.status).toBe(201);

    activeKeyId = response.body.data.key.id;
    activeRawKey = response.body.data.key.apiKey;

    expect(activeRawKey)
      .toMatch(/^whl_[a-f0-9]{8}_[a-f0-9]{64}$/);

    const list = await listKeys();

    expect(list.status).toBe(200);

    expect(list.body.data.statistics).toEqual({
      total: 1,
      active: 1,
      expired: 0,
      revoked: 0,
    });
  });

  it("does not expose raw keys or key hashes in listings", async () => {
    const response = await listKeys();

    expect(response.status).toBe(200);

    const key = response.body.data.keys.find(
      (item: { id: string }) => item.id === activeKeyId
    );

    expect(key).toBeDefined();
    expect(key).not.toHaveProperty("apiKey");
    expect(key).not.toHaveProperty("keyHash");

    expect(JSON.stringify(response.body))
      .not.toContain(activeRawKey);
  });

  it("classifies a key as expired after its expiration time", async () => {
    const response = await createKey(
      "Expiring Test Key",
      projectId,
      new Date(Date.now() + 3600000).toISOString()
    );

    expect(response.status).toBe(201);

    expiredKeyId = response.body.data.key.id;
    expiredRawKey = response.body.data.key.apiKey;

    // Move expiration into the past without waiting.
    await prisma.apiKey.update({
      where: { id: expiredKeyId },
      data: {
        expiresAt: new Date(Date.now() - 60000),
      },
    });

    const list = await listKeys();

    expect(list.status).toBe(200);

    expect(list.body.data.statistics).toEqual({
      total: 2,
      active: 1,
      expired: 1,
      revoked: 0,
    });
  });

  it("rejects expired credentials during event ingestion", async () => {
    await expectRejectedCredential(expiredRawKey);
  });

  it("updates statistics when an active key is revoked", async () => {
    const response = await revokeKey(activeKeyId);

    expect(response.status).toBe(204);

    const list = await listKeys();

    expect(list.status).toBe(200);

    expect(list.body.data.statistics).toEqual({
      total: 2,
      active: 0,
      expired: 1,
      revoked: 1,
    });
  });

  it("rejects revoked credentials during event ingestion", async () => {
    await expectRejectedCredential(activeRawKey);
  });

  it("counts revoked expired keys only as revoked", async () => {
    const response = await revokeKey(expiredKeyId);

    expect(response.status).toBe(204);

    const list = await listKeys();

    expect(list.status).toBe(200);

    expect(list.body.data.statistics).toEqual({
      total: 2,
      active: 0,
      expired: 0,
      revoked: 2,
    });

    expect(list.body.data.keys).toHaveLength(2);
  });

  it("rejects unknown but correctly formatted credentials", async () => {
    const unknownKey =
      `whl_00000000_${"0".repeat(64)}`;

    await expectRejectedCredential(unknownKey);
  });

  it("returns consistent project-wide statistics across pages", async () => {
    const response = await createKey("Permanent Test Key");

    expect(response.status).toBe(201);

    permanentKeyId = response.body.data.key.id;

    const first = await listKeys(1, 2);
    const second = await listKeys(2, 2);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    expect(first.body.data.keys).toHaveLength(2);
    expect(second.body.data.keys).toHaveLength(1);

    const statistics = {
      total: 3,
      active: 1,
      expired: 0,
      revoked: 2,
    };

    expect(first.body.data.statistics)
      .toEqual(statistics);

    expect(second.body.data.statistics)
      .toEqual(statistics);

    expect(first.body.data.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    expect(second.body.data.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });

    const ids = [
      ...first.body.data.keys,
      ...second.body.data.keys,
    ].map((key: { id: string }) => key.id);

    expect(new Set(ids).size).toBe(3);

    expect(ids).toContain(activeKeyId);
    expect(ids).toContain(expiredKeyId);
    expect(ids).toContain(permanentKeyId);
  });

  it("isolates API key listings and statistics by project", async () => {
    const created = await createKey(
      "Other Project Key",
      otherProjectId
    );

    expect(created.status).toBe(201);

    const otherKeyId = created.body.data.key.id;

    const first = await listKeys();

    const second = await listKeys(
      1,
      10,
      otherProjectId
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    expect(first.body.data.statistics).toEqual({
      total: 3,
      active: 1,
      expired: 0,
      revoked: 2,
    });

    expect(second.body.data.statistics).toEqual({
      total: 1,
      active: 1,
      expired: 0,
      revoked: 0,
    });

    expect(first.body.data.keys).toHaveLength(3);
    expect(second.body.data.keys).toHaveLength(1);

    expect(second.body.data.keys[0].id)
      .toBe(otherKeyId);

    const firstIds = first.body.data.keys.map(
      (key: { id: string }) => key.id
    );

    expect(firstIds).not.toContain(otherKeyId);
  });

  it("prevents revoking a key through another project", async () => {
    const response = await request(app)
      .delete(
        `/api/v1/projects/${otherProjectId}/api-keys/${permanentKeyId}`
      )
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(404);

    const key = await prisma.apiKey.findUniqueOrThrow({
      where: { id: permanentKeyId },
    });

    expect(key.revokedAt).toBeNull();
  });
});
