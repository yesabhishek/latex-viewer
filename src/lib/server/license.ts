import "server-only";

import { DODO_API_BASE } from "@/lib/billing";
import { digest, redis } from "@/lib/server/redis";

// Pro is unlocked by the license key Dodo Payments issues with each subscription; there are no
// accounts. Dodo's validate endpoint is public (no API key) and reports a key as valid only while
// its subscription is active, so cancelling, a lapsed renewal, or a refund turns Pro off on its own.
//
// Answers are cached so a compile rarely waits on Dodo: a valid key is re-checked after six hours,
// an invalid one after ten minutes. If Dodo cannot be reached, a key that was valid within the
// last week stays valid, so an outage there never locks out a subscriber.

export const LICENSE_COOKIE = "lv_license";
const KEY_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

const FRESH_VALID_MS = 6 * 60 * 60 * 1000;
const FRESH_INVALID_MS = 10 * 60 * 1000;
const KEEP_SECONDS = 7 * 24 * 60 * 60;

export type LicenseStatus = "valid" | "invalid" | "unknown";

type Verdict = { valid: boolean; checkedAt: number };
const memoryVerdicts = new Map<string, Verdict>();

export function isLicenseKeyShape(key: string) {
  return KEY_PATTERN.test(key);
}

export async function checkLicense(key: string): Promise<LicenseStatus> {
  if (!isLicenseKeyShape(key)) {
    return "invalid";
  }

  const cacheKey = `lv:license:${digest(key)}`;
  const cached = await readVerdict(cacheKey);
  const now = Date.now();
  if (cached && now - cached.checkedAt < (cached.valid ? FRESH_VALID_MS : FRESH_INVALID_MS)) {
    return cached.valid ? "valid" : "invalid";
  }

  const valid = await askDodo(key);
  if (valid === null) {
    return cached?.valid ? "valid" : "unknown";
  }
  await writeVerdict(cacheKey, { valid, checkedAt: now });
  return valid ? "valid" : "invalid";
}

async function askDodo(key: string): Promise<boolean | null> {
  try {
    const response = await fetch(`${DODO_API_BASE}/licenses/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ license_key: key }),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (response.status === 404 || response.status === 422) {
      return false;
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const body = (await response.json()) as { valid?: unknown };
    return body.valid === true;
  } catch (error) {
    console.warn("Could not reach Dodo Payments to check a license key.", error);
    return null;
  }
}

async function readVerdict(cacheKey: string): Promise<Verdict | null> {
  const stored = await redis(["GET", cacheKey]);
  if (typeof stored === "string") {
    const [valid, checkedAt] = stored.split(":");
    return { valid: valid === "1", checkedAt: Number(checkedAt) || 0 };
  }
  return memoryVerdicts.get(cacheKey) ?? null;
}

async function writeVerdict(cacheKey: string, verdict: Verdict) {
  memoryVerdicts.set(cacheKey, verdict);
  if (memoryVerdicts.size > 2000) {
    memoryVerdicts.delete(memoryVerdicts.keys().next().value as string);
  }
  await redis(["SET", cacheKey, `${verdict.valid ? 1 : 0}:${verdict.checkedAt}`, "EX", KEEP_SECONDS]);
}

export function readLicenseCookie(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const match = new RegExp(`(?:^|;\\s*)${LICENSE_COOKIE}=([^;]+)`).exec(cookie);
  const value = match?.[1] ? decodeURIComponent(match[1]) : null;
  return value && isLicenseKeyShape(value) ? value : null;
}

// HttpOnly and scoped to /api: page scripts cannot read the key, and only the API sees it.
export function licenseCookie(key: string | null, request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return key
    ? `${LICENSE_COOKIE}=${encodeURIComponent(key)}; Path=/api; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`
    : `${LICENSE_COOKIE}=; Path=/api; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}
