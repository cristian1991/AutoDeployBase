import { MongoClient } from "mongodb";

declare global {
  var __db__: MongoClient | undefined;
}

let client: MongoClient;

if (process.env.NODE_ENV === "production") {
  client = new MongoClient(process.env.DATABASE_URL!);
} else {
  if (!global.__db__) {
    global.__db__ = new MongoClient(process.env.DATABASE_URL!);
  }
  client = global.__db__;
}

export const db = client.db();

export async function connectDB() {
  await client.connect();
}

export async function disconnectDB() {
  await client.close();
}
