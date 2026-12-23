import { MongoClient, type Db } from "mongodb";
import { readAuthServerEnv } from "../lib/server-env";

/**
 * Server-only MongoDB singleton for BetterAuth.
 *
 * BetterAuth and the Express/Mongoose application share the same deployment's
 * database and the existing `users` collection. The client never opens its own
 * application collections: BetterAuth only adds its auth-support collections
 * (session, account, verification, jwks).
 *
 * The MongoClient is cached on globalThis so Next.js development hot reloads
 * reuse one connection pool instead of leaking clients. No connection is made
 * at module import time, which keeps `next build` and type generation offline.
 */

interface AuthMongoGlobal {
  __krishiHaatAuthMongo?: {
    readonly uri: string;
    readonly client: MongoClient;
  };
}

const authMongoGlobal = globalThis as typeof globalThis & AuthMongoGlobal;

/** Safe, credential-free connection error. */
export class AuthDatabaseConnectionError extends Error {
  constructor() {
    super("Authentication database connection failed. Check the server-side MongoDB configuration.");
    this.name = "AuthDatabaseConnectionError";
  }
}

function sameTarget(
  cached: NonNullable<AuthMongoGlobal["__krishiHaatAuthMongo"]>,
  uri: string,
): boolean {
  return cached.uri === uri;
}

/**
 * Returns the shared MongoClient for the configured BetterAuth database.
 * Creating a MongoClient does not open a socket; the driver connects lazily
 * on the first database operation.
 */
export function getAuthMongoClient(): MongoClient {
  const serverEnv = readAuthServerEnv();
  const cached = authMongoGlobal.__krishiHaatAuthMongo;
  if (cached && sameTarget(cached, serverEnv.MONGODB_URI)) {
    return cached.client;
  }

  let client: MongoClient;
  try {
    client = new MongoClient(serverEnv.MONGODB_URI, {
      appName: "krishihaat-client-auth",
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 45_000,
      maxPoolSize: 10,
      retryWrites: true,
      retryReads: true,
    });
  } catch {
    // Never forward the underlying error: it may contain connection details.
    throw new AuthDatabaseConnectionError();
  }

  if (cached) {
    // The configured target changed (for example between tests). Release the
    // previous pool without ever surfacing driver details.
    void cached.client.close().catch(() => undefined);
  }
  authMongoGlobal.__krishiHaatAuthMongo = {
    uri: serverEnv.MONGODB_URI,
    client,
  };
  client.once("close", () => {
    if (authMongoGlobal.__krishiHaatAuthMongo?.client === client) {
      delete authMongoGlobal.__krishiHaatAuthMongo;
    }
  });
  return client;
}

/** Shared Db handle passed to BetterAuth's MongoDB adapter. */
export function getAuthDatabase(): Db {
  return getAuthMongoClient().db();
}

/** Explicitly connects (used by health checks/tests); safe error, no URI. */
export async function connectAuthDatabase(): Promise<Db> {
  const client = getAuthMongoClient();
  try {
    await client.connect();
  } catch {
    throw new AuthDatabaseConnectionError();
  }
  return getAuthDatabase();
}

/** Closes and forgets the cached client. Safe to call when never connected. */
export async function closeAuthDatabase(): Promise<void> {
  const cached = authMongoGlobal.__krishiHaatAuthMongo;
  if (!cached) return;
  delete authMongoGlobal.__krishiHaatAuthMongo;
  try {
    await cached.client.close();
  } catch {
    // Closing a failed/unconnected client is a no-op for callers.
  }
}
