import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { db } from "./database.js";

const adapter = new PrismaPg(db);

export const prisma = new PrismaClient({
  adapter,
});