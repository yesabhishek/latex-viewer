import { takeCompile, type QuotaDecision } from "@/lib/server/quota";
import { compileLatex, type CompileResult } from "@/lib/server/tectonic";
import { siteConfig } from "@/lib/site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// The compiler stops itself at 25 s; this leaves room for a cold start without paying for a
// minute of wall time when something hangs.
export const maxDuration = 30;

// Slightly above the 512 KB compiler limit so JSON escaping overhead does not reject valid sources.
const MAX_BODY_BYTES = 1024 * 1024;

// Compilation is CPU-bound and a Hobby function has one vCPU, so parallel builds only slow each
// other down while the instance bills wall time. Two at once is the useful ceiling; a burst beyond
// that fails fast with 503 instead of piling up.
const MAX_CONCURRENT = 2;
let inFlight = 0;

// Per-client budget. The editor sends at most one build per pause in typing, so a person stays
// far below this; a script hammering the endpoint does not.
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const recentByClient = new Map<string, number[]>();

export async function POST(request: Request) {
  const identity = readIdentity(request);
  const ip = clientKey(request);

  // Every response carries the anonymous id cookie, so the daily allowance follows the browser.
  const reply = (body: Uint8Array<ArrayBuffer> | object, status: number, headers: Record<string, string> = {}) => {
    const merged = new Headers({ "Cache-Control": "no-store", ...headers });
    if (identity.isNew) {
      merged.append("Set-Cookie", identityCookie(identity.id, request));
    }
    return body instanceof Uint8Array
      ? new Response(body, { status, headers: merged })
      : Response.json(body, { status, headers: merged });
  };

  // Browsers tag cross-site requests; block them so another origin cannot use this as a free
  // compile backend through a visitor's browser. Same-origin, same-site, and non-browser clients
  // (which omit the header) are allowed.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return reply({ error: "Cross-site requests are not allowed." }, 403);
  }

  const retryAfter = rateLimit(ip);
  if (retryAfter > 0) {
    return reply({ error: "Too many compiles in a short time. Wait a few seconds and try again." }, 429, {
      "Retry-After": String(retryAfter),
    });
  }

  if (inFlight >= MAX_CONCURRENT) {
    return reply({ error: "The compiler is busy. Try again in a moment." }, 503, { "Retry-After": "2" });
  }

  inFlight += 1;
  try {
    const body = await readBody(request);
    if (body === null) {
      return reply({ error: "Request body is larger than the 1 MB limit." }, 413);
    }
    const source = readSource(body, request.headers.get("content-type") ?? "");
    const startedAt = performance.now();

    // Only a compile that actually starts Tectonic spends from the daily allowance.
    let quota: QuotaDecision | null = null;
    const spendQuota = async () => {
      quota = await takeCompile(identity.id, ip);
      return quota.allowed ? null : DAILY_LIMIT_REACHED;
    };

    // The editor aborts a request when newer text replaces it; passing the signal lets the
    // compiler be killed instead of finishing a PDF nobody will see.
    const result = await compileLatex(source, request.signal, spendQuota);
    const duration = Math.round(performance.now() - startedAt);
    const decided = quota as QuotaDecision | null;
    const quotaHeaders: Record<string, string> = decided
      ? { "X-Compile-Remaining": String(decided.remaining), "X-Compile-Limit": String(decided.limit) }
      : {};

    if (result === DAILY_LIMIT_REACHED && decided) {
      return reply(
        {
          error: `You have used all ${decided.limit} compiles for today. The allowance resets at midnight UTC.`,
          code: "daily_limit",
          limit: decided.limit,
          contact: siteConfig.contactEmail,
        },
        429,
        { ...quotaHeaders, "Retry-After": String(decided.resetSeconds) },
      );
    }

    if (!result.ok) {
      return reply({ error: result.error, log: result.log }, result.status, {
        ...quotaHeaders,
        "Server-Timing": `compile;dur=${duration}`,
      });
    }

    return reply(new Uint8Array(result.pdf), 200, {
      ...quotaHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="document.pdf"',
      "X-Content-Type-Options": "nosniff",
      "Server-Timing": `compile;dur=${duration}`,
      "X-Compile-Cache": result.cached ? "hit" : "miss",
    });
  } finally {
    inFlight -= 1;
  }
}

const DAILY_LIMIT_REACHED: CompileResult = { ok: false, status: 429, error: "Daily compile limit reached." };

const ID_COOKIE = "lv_id";
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// An anonymous random id: it names a browser for the daily count and carries nothing else.
function readIdentity(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = new RegExp(`(?:^|;\\s*)${ID_COOKIE}=([^;]+)`).exec(cookie);
  const existing = match?.[1];
  return existing && ID_PATTERN.test(existing) ? { id: existing, isNew: false } : { id: crypto.randomUUID(), isNew: true };
}

function identityCookie(id: string, request: Request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${ID_COOKIE}=${id}; Path=/api; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`;
}

// Vercel sets both headers from the connecting address, so clients cannot choose their own.
function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("x-real-ip") || forwarded || "unknown";
}

// Sliding-window counter kept in memory. It is per instance, which is enough to stop one client
// from monopolizing the instance that is serving it.
function rateLimit(key: string) {
  const now = Date.now();
  const recent = (recentByClient.get(key) ?? []).filter((at) => now - at < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    recentByClient.set(key, recent);
    return Math.ceil((RATE_WINDOW_MS - (now - recent[0])) / 1000);
  }
  recent.push(now);
  recentByClient.set(key, recent);
  if (recentByClient.size > 5000) {
    for (const [client, times] of recentByClient) {
      if (now - times[times.length - 1] >= RATE_WINDOW_MS) {
        recentByClient.delete(client);
      }
    }
  }
  return 0;
}

// Reads the body incrementally so an oversized upload is cut off instead of buffered in memory.
async function readBody(request: Request) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return null;
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return "";
  }

  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    received += value.byteLength;
    if (received > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function readSource(body: string, contentType: string) {
  if (!contentType.includes("application/json")) {
    return body;
  }

  try {
    const parsed = JSON.parse(body) as { source?: unknown };
    return typeof parsed.source === "string" ? parsed.source : "";
  } catch {
    return "";
  }
}
