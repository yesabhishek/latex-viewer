import { compileLatex } from "@/lib/server/tectonic";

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
  // Browsers tag cross-site requests; block them so another origin cannot use this as a free
  // compile backend through a visitor's browser. Same-origin, same-site, and non-browser clients
  // (which omit the header) are allowed.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json(
      { error: "Cross-site requests are not allowed." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const retryAfter = rateLimit(clientKey(request));
  if (retryAfter > 0) {
    return Response.json(
      { error: "Too many compiles in a short time. Wait a few seconds and try again." },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) } },
    );
  }

  if (inFlight >= MAX_CONCURRENT) {
    return Response.json(
      { error: "The compiler is busy. Try again in a moment." },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "2" } },
    );
  }

  inFlight += 1;
  try {
    const body = await readBody(request);
    if (body === null) {
      return Response.json(
        { error: "Request body is larger than the 1 MB limit." },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    const source = readSource(body, request.headers.get("content-type") ?? "");
    const startedAt = performance.now();
    // The editor aborts a request when newer text replaces it; passing the signal lets the
    // compiler be killed instead of finishing a PDF nobody will see.
    const result = await compileLatex(source, request.signal);
    const duration = Math.round(performance.now() - startedAt);

    if (!result.ok) {
      return Response.json(
        { error: result.error, log: result.log },
        { status: result.status, headers: { "Cache-Control": "no-store", "Server-Timing": `compile;dur=${duration}` } },
      );
    }

    return new Response(new Uint8Array(result.pdf), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="document.pdf"',
        "X-Content-Type-Options": "nosniff",
        "Server-Timing": `compile;dur=${duration}`,
        "X-Compile-Cache": result.cached ? "hit" : "miss",
      },
    });
  } finally {
    inFlight -= 1;
  }
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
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
