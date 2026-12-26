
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

describe("Endpoint Configuration API", () => {
  let userId: string;
  let token: string;
  let projectId: string;
  let otherProjectId: string;
  let baseUrl: string;
  let endpointId: string;
  let secondEndpointId: string;

  const destination = "https://8.8.8.8/orders";

  beforeAll(async () => {
    const user = await createTestUser();

    userId = user.userId;
    token = user.token;

    const project = await createTestProject(userId);
    const otherProject = await createTestProject(userId);

    projectId = project.id;
    otherProjectId = otherProject.id;

    baseUrl = `/api/v1/projects/${projectId}/endpoints`;
  });

  afterAll(async () => {
    const projectIds = [
      projectId,
      otherProjectId,
    ].filter(Boolean);

    if (projectIds.length > 0) {
      await prisma.endpoint.deleteMany({
        where: {
          projectId: { in: projectIds },
        },
      });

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

  function createEndpoint(
    name: string,
    url: string,
    eventTypes: string[] = [],
    isActive = true,
    targetUrl = baseUrl
  ) {
    return request(app)
      .post(targetUrl)
      .set("Authorization", `Bearer ${token}`)
      .send({
        name,
        url,
        eventTypes,
        isActive,
      });
  }

  function updateEndpoint(
    id: string,
    input: {
      name?: string;
      url?: string;
      eventTypes?: string[];
      isActive?: boolean;
    }
  ) {
    return request(app)
      .patch(`${baseUrl}/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send(input);
  }

  function listEndpoints(page = 1, limit = 10) {
    return request(app)
      .get(`${baseUrl}?page=${page}&limit=${limit}`)
      .set("Authorization", `Bearer ${token}`);
  }

  function deleteEndpoint(id: string) {
    return request(app)
      .delete(`${baseUrl}/${id}`)
      .set("Authorization", `Bearer ${token}`);
  }

  it("returns zero statistics for an empty project", async () => {
    const response = await listEndpoints();

    expect(response.status).toBe(200);
    expect(response.body.data.statistics).toEqual({
      total: 0,
      active: 0,
      inactive: 0,
    });
  });

  it("creates an initial endpoint configuration", async () => {
    const response = await createEndpoint(
      "Order Service",
      destination,
      ["order.created", "order.updated"]
    );

    expect(response.status).toBe(201);

    endpointId = response.body.data.endpoint.id;
  });

  it("rejects identical endpoint configurations with different names", async () => {
    const response = await createEndpoint(
      "Order Service Copy",
      destination,
      ["order.created", "order.updated"]
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );
  });

  it("rejects duplicates regardless of subscription ordering", async () => {
    const response = await createEndpoint(
      "Reordered Subscriptions",
      destination,
      ["order.updated", "order.created"]
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );
  });

  it("rejects duplicates regardless of active status", async () => {
    const response = await createEndpoint(
      "Inactive Copy",
      destination,
      ["order.created", "order.updated"],
      false
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );
  });

  it("allows the same URL with different subscriptions", async () => {
    const response = await createEndpoint(
      "Payment Service",
      destination,
      ["payment.completed"],
      false
    );

    expect(response.status).toBe(201);

    secondEndpointId = response.body.data.endpoint.id;
  });

  it("rejects updates that produce duplicate configurations", async () => {
    const response = await updateEndpoint(
      secondEndpointId,
      {
        eventTypes: [
          "order.updated",
          "order.created",
        ],
      }
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );

    const endpoint = await prisma.endpoint.findUniqueOrThrow({
      where: { id: secondEndpointId },
    });

    expect(endpoint.eventTypes).toEqual([
      "payment.completed",
    ]);
  });

  it("allows editing an endpoint without conflicting with itself", async () => {
    const response = await updateEndpoint(endpointId, {
      name: "Updated Order Service",
      url: destination,
      eventTypes: [
        "order.updated",
        "order.created",
      ],
    });

    expect(response.status).toBe(200);
    expect(response.body.data.endpoint.name).toBe(
      "Updated Order Service"
    );
  });

  it("allows identical configurations in different projects", async () => {
    const response = await createEndpoint(
      "Other Project Order Service",
      destination,
      ["order.created", "order.updated"],
      true,
      `/api/v1/projects/${otherProjectId}/endpoints`
    );

    expect(response.status).toBe(201);
  });

  it("rejects duplicate all-event subscriptions", async () => {
    const url = "https://8.8.8.8/all-events";

    const first = await createEndpoint(
      "All Events",
      url
    );

    expect(first.status).toBe(201);

    const duplicate = await createEndpoint(
      "All Events Copy",
      url
    );

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );

    const deletion = await deleteEndpoint(
      first.body.data.endpoint.id
    );

    expect(deletion.status).toBe(204);
  });

  it("returns project-wide statistics across pagination", async () => {
    const firstPage = await listEndpoints(1, 1);
    const secondPage = await listEndpoints(2, 1);

    const expectedStatistics = {
      total: 2,
      active: 1,
      inactive: 1,
    };

    for (const response of [firstPage, secondPage]) {
      expect(response.status).toBe(200);

      expect(response.body.data.endpoints).toHaveLength(1);

      expect(response.body.data.statistics).toEqual(
        expectedStatistics
      );

      expect(response.body.data.pagination.total).toBe(2);

      expect(response.body.data.pagination.totalPages).toBe(2);
    }

    expect(firstPage.body.data.endpoints[0].id).not.toBe(
      secondPage.body.data.endpoints[0].id
    );
  });

  it("updates statistics after activation", async () => {
    const response = await updateEndpoint(
      secondEndpointId,
      { isActive: true }
    );

    expect(response.status).toBe(200);

    const listing = await listEndpoints();

    expect(listing.status).toBe(200);

    expect(listing.body.data.statistics).toEqual({
      total: 2,
      active: 2,
      inactive: 0,
    });
  });

  it("excludes soft-deleted endpoints from statistics", async () => {
    const response = await deleteEndpoint(endpointId);

    expect(response.status).toBe(204);

    const listing = await listEndpoints();

    expect(listing.status).toBe(200);

    expect(listing.body.data.statistics).toEqual({
      total: 1,
      active: 1,
      inactive: 0,
    });
  });

  it("allows re-registration after soft deletion", async () => {
    const response = await createEndpoint(
      "Replacement Order Service",
      destination,
      ["order.created", "order.updated"]
    );

    expect(response.status).toBe(201);

    expect(response.body.data.endpoint.id).not.toBe(
      endpointId
    );
  });

  it("prevents concurrent duplicate creation", async () => {
    const url = "https://8.8.8.8/concurrent";

    const responses = await Promise.all([
      createEndpoint(
        "Concurrent Endpoint A",
        url,
        ["order.created"]
      ),
      createEndpoint(
        "Concurrent Endpoint B",
        url,
        ["order.created"]
      ),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([201, 409]);

    const rejected = responses.find(
      (response) => response.status === 409
    );

    expect(rejected?.body.error.code).toBe(
      "DUPLICATE_ENDPOINT"
    );

    const count = await prisma.endpoint.count({
      where: {
        projectId,
        url,
        deletedAt: null,
      },
    });

    expect(count).toBe(1);
  });
});
