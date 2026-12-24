import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { prisma } from "../src/config/prisma.js";
import { db } from "../src/config/database.js";
import { AppError } from "../src/utils/app-error.js";

import {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
} from "../src/modules/projects/project.service.js";

async function runTests() {
  const suffix = randomUUID();
  const userIds: string[] = [];

  try {
    // Create isolated test users
    const userA = await prisma.user.create({
      data: {
        name: "Automated Test User A",
        email: `test-a-${suffix}@example.com`,
        passwordHash: "unused-test-placeholder",
      },
    });

    userIds.push(userA.id);

    const userB = await prisma.user.create({
      data: {
        name: "Automated Test User B",
        email: `test-b-${suffix}@example.com`,
        passwordHash: "unused-test-placeholder",
      },
    });

    userIds.push(userB.id);

    // Test 1: Project creation
    const projectA = await createProject(userA.id, {
      name: "Test Project A",
      description: "Automated testing",
    });

    assert.equal(projectA.name, "Test Project A");

    console.log("PASS: Project creation");

    // Test 2: Project listing
    const resultA = await listProjects(userA.id, {
      page: 1,
      limit: 10,
    });

    assert.equal(resultA.projects.length, 1);
    assert.equal(resultA.pagination.total, 1);
    assert.equal(resultA.projects[0]?.id, projectA.id);

    console.log("PASS: Project listing");

    // Test 3: Project retrieval
    const retrieved = await getProject(
      userA.id,
      projectA.id
    );

    assert.equal(retrieved.id, projectA.id);

    console.log("PASS: Project retrieval");

    // Test 4: Project update
    const updated = await updateProject(
      userA.id,
      projectA.id,
      { name: "Updated Project A" }
    );

    assert.equal(updated.name, "Updated Project A");

    console.log("PASS: Project update");

    // Test 5: Cross-user listing
    const resultB = await listProjects(userB.id, {
      page: 1,
      limit: 10,
    });

    assert.equal(resultB.projects.length, 0);

    console.log("PASS: Cross-user listing isolation");

    const isNotFound = (error: unknown) =>
      error instanceof AppError &&
      error.statusCode === 404 &&
      error.code === "PROJECT_NOT_FOUND";

    // Test 6: Cross-user retrieval
    await assert.rejects(
      () => getProject(userB.id, projectA.id),
      isNotFound
    );

    console.log("PASS: Cross-user retrieval blocked");

    // Test 7: Cross-user update
    await assert.rejects(
      () =>
        updateProject(userB.id, projectA.id, {
          name: "Unauthorized update",
        }),
      isNotFound
    );

    console.log("PASS: Cross-user update blocked");

    // Test 8: Cross-user deletion
    await assert.rejects(
      () => deleteProject(userB.id, projectA.id),
      isNotFound
    );

    console.log("PASS: Cross-user deletion blocked");

    // Test 9: Project integrity
    const unchanged = await getProject(
      userA.id,
      projectA.id
    );

    assert.equal(unchanged.name, "Updated Project A");

    console.log("PASS: Project integrity preserved");

    // Test 10: Soft deletion
    await deleteProject(userA.id, projectA.id);

    const deleted = await prisma.project.findUnique({
      where: { id: projectA.id },
    });

    assert.ok(deleted);
    assert.ok(deleted.deletedAt);

    console.log("PASS: Soft deletion");

    // Test 11: Deleted project excluded from listing
    const afterDeletion = await listProjects(userA.id, {
      page: 1,
      limit: 10,
    });

    assert.equal(afterDeletion.projects.length, 0);
    assert.equal(afterDeletion.pagination.total, 0);

    console.log("PASS: Deleted project excluded");

    // Test 12: Deleted project access blocked
    await assert.rejects(
      () => getProject(userA.id, projectA.id),
      isNotFound
    );

    await assert.rejects(
      () =>
        updateProject(userA.id, projectA.id, {
          name: "Invalid update",
        }),
      isNotFound
    );

    await assert.rejects(
      () => deleteProject(userA.id, projectA.id),
      isNotFound
    );

    console.log("PASS: Deleted project access blocked");

    console.log("\nAll project tests passed!");
  } finally {
    // Remove only records created by this test
    await prisma.$transaction([
      prisma.project.deleteMany({
        where: {
          ownerId: { in: userIds },
        },
      }),
      prisma.authSession.deleteMany({
        where: {
          userId: { in: userIds },
        },
      }),
      prisma.user.deleteMany({
        where: {
          id: { in: userIds },
        },
      }),
    ]);

    console.log("Test data cleaned up");
  }
}

runTests()
  .catch((error) => {
    console.error("Project tests failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      await db.end();
    }
  });