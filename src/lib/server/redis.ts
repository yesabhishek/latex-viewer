import "server-only";

import { createHash } from "node:crypto";

// Upstash Redis over its REST API (the free tier is plenty). Every function instance shares it.
// Callers get null when Redis is not configured or does not answer, and fall back to counting
// in the instance's own memory.

const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

let warnedNoRedis = false;

export async function redis(command: (string | number)[]): Promise<unknown | null> {
  if (!redisUrl || !redisToken) {
    if (!warnedNoRedis) {
      warnedNoRedis = true;
      console.warn("Redis is not configured: limits are counted per instance. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to share them.");
    }
    return null;
  }

  try {
    const response = await fetch(redisUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || body.error) {
      throw new Error(body.error ?? `HTTP ${response.status}`);
    }
    return body.result ?? null;
  } catch (error) {
    console.warn("Redis request failed; using this instance's memory instead.", error);
    return null;
  }
}

// Keys never hold a raw IP address, browser id, or license key: only a short one-way hash.
export function digest(value: string) {
  return createHash("sha256").update(`lv:${value}`).digest("base64url").slice(0, 22);
}
