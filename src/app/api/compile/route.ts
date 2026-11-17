import { compileLatex } from "@/lib/server/tectonic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Slightly above the 512 KB compiler limit so JSON escaping overhead does not reject valid sources.
const MAX_BODY_BYTES = 1024 * 1024;

// Compilation is CPU- and time-bound. Cap how many run at once on a warm instance so a burst of
// requests fails fast with 503 instead of piling up and exhausting the function's memory or time.
const MAX_CONCURRENT = 4;
let inFlight = 0;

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
    const result = await compileLatex(source);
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
