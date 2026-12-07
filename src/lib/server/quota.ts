import "server-only";

import { LIMITS, type PlanId } from "@/lib/plans";
import { digest, redis } from "@/lib/server/redis";

// Daily compile allowance. Every real Tectonic run spends one; cached PDFs, repeats of a build
// already running, and rejected documents are free. The counters that apply depend on the plan:
//
// Free
// - per browser, keyed by an anonymous id cookie (LIMITS.free);
// - per IP address, a looser ceiling (LIMITS.freePerIp) so clearing cookies or opening private
//   windows cannot mint unlimited allowances;
// - one shared pool for every free user (LIMITS.freePool), which keeps the whole app inside the
//   Vercel Hobby CPU allowance however many people show up.
//
// Pro
// - per license key (LIMITS.pro), shared by every browser that uses the key. Pro compiles do not
//   draw from the free pool.
//
// Counters live in Redis so every function instance shares them. Without Redis, or if it is
// unreachable, each instance counts in memory: still a cap, but it resets with the instance.

const KEY_TTL_SECONDS = 2 * 24 * 60 * 60;

export type QuotaScope = "user" | "ip" | "pool" | "pro";

export type QuotaDecision = {
  plan: PlanId;
  allowed: boolean;
  // The counter that ran out, when one did.
  exhausted: QuotaScope | null;
  remaining: number;
  limit: number;
  resetSeconds: number;
};

type Counter = { scope: QuotaScope; key: string; limit: number };

export type QuotaSubject = { plan: "free"; userId: string; ip: string } | { plan: "pro"; licenseKey: string };

// Checks every counter and spends from all of them only when none is exhausted, atomically, so a
// rejected attempt never eats into anyone else's allowance. Returns {allowed, count1, count2, ...}.
const TAKE_SCRIPT = `
local n = #KEYS
local reply = {1}
for i = 1, n do
  reply[i + 1] = tonumber(redis.call('GET', KEYS[i]) or '0')
  if reply[i + 1] >= tonumber(ARGV[i]) then
    reply[1] = 0
  end
end
if reply[1] == 0 then
  return reply
end
for i = 1, n do
  reply[i + 1] = redis.call('INCR', KEYS[i])
  redis.call('EXPIRE', KEYS[i], ARGV[n + 1])
end
return reply
`;

export async function takeCompile(subject: QuotaSubject): Promise<QuotaDecision> {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const counters = countersFor(subject, day);

  const result = (await takeInRedis(counters)) ?? takeInMemory(counters, day);
  const [allowed, counts] = result;
  const exhausted = allowed ? null : (counters.find((counter, i) => counts[i] >= counter.limit)?.scope ?? counters[0].scope);
  // The person-level counter is what the status bar shows; the others only ever lower it.
  const primary = counters[0];
  const remaining = Math.max(0, Math.min(...counters.map((counter, i) => counter.limit - counts[i])));

  return {
    plan: subject.plan,
    allowed,
    exhausted,
    remaining,
    limit: primary.limit,
    resetSeconds: secondsUntilUtcMidnight(now),
  };
}

function countersFor(subject: QuotaSubject, day: string): Counter[] {
  const prefix = `lv:quota:${day}`;
  if (subject.plan === "pro") {
    return [{ scope: "pro", key: `${prefix}:pro:${digest(subject.licenseKey)}`, limit: LIMITS.pro }];
  }
  return [
    { scope: "user", key: `${prefix}:user:${digest(subject.userId)}`, limit: LIMITS.free },
    { scope: "ip", key: `${prefix}:ip:${digest(subject.ip)}`, limit: LIMITS.freePerIp },
    { scope: "pool", key: `${prefix}:pool`, limit: LIMITS.freePool },
  ];
}

async function takeInRedis(counters: Counter[]): Promise<[boolean, number[]] | null> {
  const result = await redis([
    "EVAL",
    TAKE_SCRIPT,
    counters.length,
    ...counters.map((counter) => counter.key),
    ...counters.map((counter) => counter.limit),
    KEY_TTL_SECONDS,
  ]);
  if (!Array.isArray(result) || result.length !== counters.length + 1) {
    return null;
  }
  const [allowed, ...counts] = result.map(Number);
  return [allowed === 1, counts];
}

const memoryCounts = new Map<string, number>();
let memoryDay = "";

function takeInMemory(counters: Counter[], day: string): [boolean, number[]] {
  if (day !== memoryDay) {
    memoryCounts.clear();
    memoryDay = day;
  }
  const counts = counters.map((counter) => memoryCounts.get(counter.key) ?? 0);
  if (counters.some((counter, i) => counts[i] >= counter.limit)) {
    return [false, counts];
  }
  counters.forEach((counter, i) => memoryCounts.set(counter.key, counts[i] + 1));
  return [true, counts.map((count) => count + 1)];
}

function secondsUntilUtcMidnight(now: Date) {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((midnight - now.getTime()) / 1000));
}
