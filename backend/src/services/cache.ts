import type { RedisClientType } from "redis";

let cacheClient: RedisClientType | undefined;

/** Provides the connected optional Redis client used by cache operations. */
export function configureCache(client?: RedisClientType): void {
  cacheClient = client;
}

/** Loads JSON from Redis or computes and stores it for the requested TTL. */
export async function cacheAside<T>(key: string, load: () => Promise<T>, ttlSeconds = 60): Promise<T> {
  if (!cacheClient) return load();
  const cached = await cacheClient.get(key);
  if (cached !== null) return JSON.parse(cached) as T;
  const value = await load();
  await cacheClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
  return value;
}

/** Removes one cached key after its source data changes. */
export async function invalidateCache(key: string): Promise<void> {
  if (cacheClient) await cacheClient.del(key);
}
