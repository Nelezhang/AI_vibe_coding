import { MongoClient, type Db } from "mongodb";

declare global {
  var mongoClientPromise: Promise<MongoClient> | undefined;
}

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI. Copy .env.example to .env.local and configure MongoDB.");
  }
  if (global.mongoClientPromise) return global.mongoClientPromise;
  const promise = new MongoClient(uri).connect();
  global.mongoClientPromise = promise;
  void promise.catch(() => {
    if (global.mongoClientPromise === promise) global.mongoClientPromise = undefined;
  });
  return promise;
}

export async function getDatabase(): Promise<Db> {
  const databaseName = process.env.MONGODB_DB;
  if (!databaseName) {
    throw new Error("Missing MONGODB_DB. Set the database name in .env.local.");
  }
  return (await getClientPromise()).db(databaseName);
}
