import { MongoClient } from "mongodb";

declare global {
  var __db__: MongoClient | undefined;
}

let client: MongoClient;

if (import.meta.env.PROD) {
  client = new MongoClient(import.meta.env.DATABASE_URL);
} else {
  if (!globalThis.__db__) {
    globalThis.__db__ = new MongoClient(import.meta.env.DATABASE_URL);
  }
  client = globalThis.__db__;
}

export const db = client.db();

export async function connectDB() {
  await client.connect();
}
