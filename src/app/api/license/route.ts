import { isSelfHosted } from "@/lib/deployment";
import { checkLicense, isLicenseKeyShape, licenseCookie, readLicenseCookie } from "@/lib/server/license";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

// Turns Pro on or off in this browser by storing (or clearing) the license key in an HttpOnly
// cookie that only /api can read.
//
//   GET     -> { plan }                      the plan this browser compiles on
//   POST    { licenseKey } -> { plan }       checks the key with Dodo, then stores it
//   DELETE  -> { plan: "free" }              forgets the key in this browser

const ATTEMPT_WINDOW_MS = 60_000;
const ATTEMPT_LIMIT = 8;
const attempts = new Map<string, number[]>();

export async function GET(request: Request) {
  if (isSelfHosted) {
    return notAvailable();
  }
  const key = readLicenseCookie(request);
  if (!key) {
    return Response.json({ plan: "free" }, { headers: { "Cache-Control": "no-store" } });
  }
  const status = await checkLicense(key);
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (status === "invalid") {
    headers.append("Set-Cookie", licenseCookie(null, request));
  }
  return Response.json({ plan: status === "invalid" ? "free" : "pro", checked: status !== "unknown" }, { headers });
}

export async function POST(request: Request) {
  if (isSelfHosted) {
    return notAvailable();
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (tooManyAttempts(clientKey(request))) {
    return Response.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429, headers: { "Retry-After": "60" } });
  }

  const body = (await request.json().catch(() => ({}))) as { licenseKey?: unknown };
  const key = typeof body.licenseKey === "string" ? body.licenseKey.trim() : "";
  if (!isLicenseKeyShape(key)) {
    return Response.json({ error: "That does not look like a license key. Copy it from your Dodo Payments receipt." }, { status: 400 });
  }

  const status = await checkLicense(key);
  if (status === "invalid") {
    return Response.json(
      { error: "This license key is not active. If your subscription renewed recently, try again in a few minutes, or contact support." },
      { status: 400 },
    );
  }
  if (status === "unknown") {
    return Response.json({ error: "Could not reach the payment provider to check the key. Try again shortly." }, { status: 503 });
  }

  return Response.json(
    { plan: "pro" },
    { headers: { "Cache-Control": "no-store", "Set-Cookie": licenseCookie(key, request) } },
  );
}

export async function DELETE(request: Request) {
  if (isSelfHosted) {
    return notAvailable();
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  return Response.json({ plan: "free" }, { headers: { "Cache-Control": "no-store", "Set-Cookie": licenseCookie(null, request) } });
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") || forwarded || "unknown";
}

// Per-instance limit on key checks, so this route cannot be used to probe keys quickly.
function tooManyAttempts(client: string) {
  const now = Date.now();
  const recent = (attempts.get(client) ?? []).filter((at) => now - at < ATTEMPT_WINDOW_MS);
  recent.push(now);
  attempts.set(client, recent);
  if (attempts.size > 5000) {
    attempts.clear();
  }
  return recent.length > ATTEMPT_LIMIT;
}

// Self-hosted instances have no Pro plan to unlock.
function notAvailable() {
  return Response.json({ error: "Licenses are not used on self-hosted instances." }, { status: 404 });
}
