import { PrismaClient } from "@prisma/client";

declare global {
  var __db__: PrismaClient | undefined;
}

let prisma: PrismaClient;

if (import.meta.env.PROD) {
  prisma = new PrismaClient();
} else {
  if (!globalThis.__db__) {
    globalThis.__db__ = new PrismaClient();
  }
  prisma = globalThis.__db__;
}

export const db = prisma;
