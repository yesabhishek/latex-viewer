import "server-only";

// Daily compile allowance. Every real Tectonic run spends one; cached PDFs, repeats of a build
// already running, and rejected documents are free. Two counters guard it:
//
// - per browser, keyed by an anonymous id cookie, so each person gets DAILY_COMPILE_LIMIT;
// - per IP address, a looser ceiling (DAILY_COMPILE_LIMIT_PER_IP) so clearing cookies or opening
//   private windows cannot mint unlimited allowances, while a shared office or campus network
//   still fits several people.
//
// Counters live in Upstash Redis (the free tier is plenty) so every function instance shares
// them. Without Redis configured, or if Redis is unreachable, each instance counts in memory:
// still a cap, but it resets whenever the instance does.

export const DAILY_LIMIT = positiveInt(process.env.DAILY_COMPILE_LIMIT, 10);
const DAILY_LIMIT_PER_IP = positiveInt(process.env.DAILY_COMPILE_LIMIT_PER_IP, DAILY_LIMIT * 3);
const KEY_TTL_SECONDS = 2 * 24 * 60 * 60;

const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export type QuotaDecision = { allowed: boolean; remaining: number; limit: number; resetSeconds: number };

// Checks both counters and spends from both only when neither is exhausted, atomically, so a
// rejected attempt never eats into the allowance of others on the same network.
const TAKE_SCRIPT = `
local user = tonumber(redis.call('GET', KEYS[1]) or '0')
local ip = tonumber(redis.call('GET', KEYS[2]) or '0')
if user >= tonumber(ARGV[1]) or ip >= tonumber(ARGV[2]) then
  return {0, user, ip}
end
user = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
ip = redis.call('INCR', KEYS[2])
redis.call('EXPIRE', KEYS[2], ARGV[3])
return {1, user, ip}
`;

export async function takeCompile(userId: string, ip: string): Promise<QuotaDecision> {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const userKey = `lv:quota:${day}:user:${userId}`;
  const ipKey = `lv:quota:${day}:ip:${ip}`;

  const counts = (await takeInRedis(userKey, ipKey)) ?? takeInMemory(userKey, ipKey, day);
  const [allowed, user, ipCount] = counts;
  return {
    allowed,
    remaining: Math.max(0, Math.min(DAILY_LIMIT - user, DAILY_LIMIT_PER_IP - ipCount)),
    limit: DAILY_LIMIT,
    resetSeconds: secondsUntilUtcMidnight(now),
  };
}

let warnedNoRedis = false;

async function takeInRedis(userKey: string, ipKey: string): Promise<[boolean, number, number] | null> {
  if (!redisUrl || !redisToken) {
    if (!warnedNoRedis) {
      warnedNoRedis = true;
      console.warn("Daily compile limit is counted per instance: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to share it.");
    }
    return null;
  }

  try {
    const response = await fetch(redisUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", TAKE_SCRIPT, "2", userKey, ipKey, DAILY_LIMIT, DAILY_LIMIT_PER_IP, KEY_TTL_SECONDS]),
      signal: AbortSignal.timeout(2000),
      cache: "no-store",
    });
    const body = (await response.json()) as { result?: unknown; error?: string };
    if (!response.ok || !Array.isArray(body.result)) {
      throw new Error(body.error ?? `HTTP ${response.status}`);
    }
    const [allowed, user, ip] = body.result.map(Number);
    return [allowed === 1, user, ip];
  } catch (error) {
    console.warn("Redis quota check failed; counting in memory for this request.", error);
    return null;
  }
}

const memoryCounts = new Map<string, number>();
let memoryDay = "";

function takeInMemory(userKey: string, ipKey: string, day: string): [boolean, number, number] {
  if (day !== memoryDay) {
    memoryCounts.clear();
    memoryDay = day;
  }
  const user = memoryCounts.get(userKey) ?? 0;
  const ip = memoryCounts.get(ipKey) ?? 0;
  if (user >= DAILY_LIMIT || ip >= DAILY_LIMIT_PER_IP) {
    return [false, user, ip];
  }
  memoryCounts.set(userKey, user + 1);
  memoryCounts.set(ipKey, ip + 1);
  return [true, user + 1, ip + 1];
}

function secondsUntilUtcMidnight(now: Date) {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((midnight - now.getTime()) / 1000));
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
