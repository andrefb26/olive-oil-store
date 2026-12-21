import "server-only";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const createClient = (connectionString: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// Workers forbid using one request's connection in another, so there each
// request gets its own client, keyed on its execution context. Hyperdrive pools
// the real database connections.
const perRequest = new WeakMap<object, PrismaClient>();
// Elsewhere (next dev, tests, scripts) one client per process; dev hot reload
// would otherwise open a new pool on every change.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function current(): PrismaClient {
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    const { env, ctx } = getCloudflareContext();
    let client = perRequest.get(ctx);
    if (!client) perRequest.set(ctx, (client = createClient(env.HYPERDRIVE.connectionString)));
    return client;
  }
  return (globalForPrisma.prisma ??= createClient(process.env.DATABASE_URL ?? ""));
}

// Same `prisma` import as before for every caller; it resolves the right client on use.
export const prisma = new Proxy({} as PrismaClient, {
  get(_, property) {
    const client = current();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/** A unique-constraint violation, optionally on a specific field. */
export function isUniqueViolation(error: unknown, field?: string): boolean {
  const e = error as {
    code?: string;
    meta?: { target?: string | string[]; driverAdapterError?: { cause?: { constraint?: { fields?: string[] } } } };
  };
  if (e?.code !== "P2002") return false;
  if (!field) return true;
  // The pg driver adapter reports the fields under driverAdapterError instead of target.
  const target = e.meta?.target ?? e.meta?.driverAdapterError?.cause?.constraint?.fields;
  const fields = Array.isArray(target) ? target : [target];
  return fields.some((f) => typeof f === "string" && f.includes(field));
}
