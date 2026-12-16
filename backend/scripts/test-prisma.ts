import { prisma } from "../src/config/prisma.js";
import { db } from "../src/config/database.js";

async function main() {
  try {
    const count = await prisma.user.count();

    console.log("Prisma connection successful");
    console.log("Total users:", count);
  } catch (error) {
    console.error("Prisma connection failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
    await db.end();
  }
}

void main();