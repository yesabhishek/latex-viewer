import "server-only";

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

import { findUnsafeFileAccess } from "./guard";
import { normalizeSourceForCompiler } from "./shims";

const MAX_SOURCE_BYTES = 512 * 1024;
// Every second here is billed CPU. A real document finishes in a few seconds once the package
// cache is warm, so anything this slow is almost always a runaway macro loop.
// Self-hosted instances can allow more with COMPILE_TIMEOUT_SECONDS.
const COMPILE_TIMEOUT_MS = (Number.parseInt(process.env.COMPILE_TIMEOUT_SECONDS ?? "", 10) || 25) * 1000;
const CACHE_MAX_ENTRIES = 24;
const CACHE_MAX_BYTES = 48 * 1024 * 1024;

export type CompileResult =
  | { ok: true; pdf: Buffer; cached: boolean }
  | { ok: false; status: number; error: string; log?: string };

// Runs only when a new Tectonic process is about to start: not for cached PDFs or for a request
// that joins an identical build already running. Returning a result rejects the compile.
export type BeforeRun = () => Promise<CompileResult | null>;

const CANCELLED: CompileResult = { ok: false, status: 499, error: "Compilation was cancelled." };

// Warm instances keep recent PDFs so repeated or reverted sources return instantly.
const pdfCache = new Map<string, Buffer>();
let pdfCacheBytes = 0;

// Identical sources share one compile. The compiler is killed once every request waiting on it
// has gone away, so a build the editor already replaced stops burning CPU.
type Job = { key: string; promise: Promise<CompileResult>; controller: AbortController; waiters: number };
const inflight = new Map<string, Job>();

// Tectonic downloads its package bundle on first use. Until one compile has finished, run them
// one at a time so concurrent cold starts do not race on the shared cache.
let cacheWarm = false;
let warmupQueue: Promise<unknown> = Promise.resolve();

// Serverless file systems are read-only outside /tmp, so the cache lives there.
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const runtimeCacheDir = path.join(tmpdir(), "tectonic-cache");
// The compiler only gets the variables it needs, so project secrets in process.env never reach
// the process that handles untrusted LaTeX.
const compilerEnv: NodeJS.ProcessEnv = {
  NODE_ENV: process.env.NODE_ENV,
  PATH: process.env.PATH,
  LANG: process.env.LANG,
  TMPDIR: process.env.TMPDIR,
  TZ: process.env.TZ,
  HOME: isServerless ? tmpdir() : process.env.HOME,
  ...(isServerless ? { XDG_CACHE_HOME: runtimeCacheDir } : { XDG_CACHE_HOME: process.env.XDG_CACHE_HOME }),
  ...(process.env.HTTPS_PROXY ? { HTTPS_PROXY: process.env.HTTPS_PROXY } : {}),
};

// scripts/warm-tectonic-cache.mjs ships a cache with the function. Copying it into /tmp on cold
// start skips most package downloads and the LaTeX format build.
let cacheSeed: Promise<void> | null = null;

function seedCompilerCache() {
  cacheSeed ??= (async () => {
    if (!isServerless || existsSync(runtimeCacheDir)) {
      return;
    }
    const bundled = [path.join(process.cwd(), "node_modules", ".cache", "tectonic"), "/var/task/node_modules/.cache/tectonic"].find(
      (dir) => existsSync(/*turbopackIgnore: true*/ dir),
    );
    if (!bundled) {
      return;
    }
    const startedAt = performance.now();
    await cp(/*turbopackIgnore: true*/ bundled, runtimeCacheDir, { recursive: true });
    console.log(`Seeded Tectonic cache from ${bundled} in ${Math.round(performance.now() - startedAt)} ms`);
  })().catch((error: unknown) => {
    console.warn("Could not seed the Tectonic cache; packages will download on demand.", error);
  });
  return cacheSeed;
}

export async function compileLatex(source: string, signal?: AbortSignal, beforeRun?: BeforeRun): Promise<CompileResult> {
  if (!source.trim()) {
    return { ok: false, status: 400, error: "No LaTeX source was provided." };
  }

  const compilerSource = normalizeSourceForCompiler(source);

  if (Buffer.byteLength(compilerSource, "utf8") > MAX_SOURCE_BYTES) {
    return { ok: false, status: 413, error: "LaTeX source is larger than the 512 KB limit." };
  }

  const unsafe = findUnsafeFileAccess(compilerSource);
  if (unsafe) {
    return { ok: false, status: 400, error: unsafe };
  }

  const key = createHash("sha256").update(compilerSource).digest("hex");
  const cached = pdfCache.get(key);
  if (cached) {
    pdfCache.delete(key);
    pdfCache.set(key, cached);
    return { ok: true, pdf: cached, cached: true };
  }

  if (signal?.aborted) {
    return CANCELLED;
  }

  let job = inflight.get(key);
  if (!job && beforeRun) {
    const rejection = await beforeRun();
    if (rejection) {
      return rejection;
    }
    if (signal?.aborted) {
      return CANCELLED;
    }
    job = inflight.get(key);
  }
  if (!job) {
    const controller = new AbortController();
    const created: Job = {
      key,
      controller,
      waiters: 0,
      promise: runSerializedUntilWarm(compilerSource, controller.signal)
        .catch((error: unknown): CompileResult => ({
          ok: false,
          status: 500,
          error: "Unable to compile LaTeX.",
          log: error instanceof Error ? error.message : String(error),
        }))
        .then((result) => {
          if (result.ok) {
            remember(key, result.pdf);
          }
          return result;
        })
        .finally(() => {
          if (inflight.get(key) === created) {
            inflight.delete(key);
          }
        }),
    };
    job = created;
    inflight.set(key, job);
  }

  return waitFor(job, signal);
}

function waitFor(job: Job, signal?: AbortSignal): Promise<CompileResult> {
  job.waiters += 1;
  if (!signal) {
    // A caller that cannot cancel keeps the job alive for good.
    return job.promise;
  }

  return new Promise((resolve) => {
    const onAbort = () => {
      job.waiters -= 1;
      if (job.waiters === 0) {
        if (inflight.get(job.key) === job) {
          inflight.delete(job.key);
        }
        job.controller.abort();
      }
      resolve(CANCELLED);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    void job.promise.then((result) => {
      signal.removeEventListener("abort", onAbort);
      resolve(result);
    });
  });
}

async function runSerializedUntilWarm(compilerSource: string, signal: AbortSignal) {
  if (cacheWarm) {
    return runCompile(compilerSource, signal);
  }

  const run = warmupQueue.then(() => runCompile(compilerSource, signal));
  warmupQueue = run.catch(() => undefined);
  const result = await run;
  if (result.ok || result.status === 422) {
    cacheWarm = true;
  }
  return result;
}

async function runCompile(compilerSource: string, signal: AbortSignal): Promise<CompileResult> {
  if (signal.aborted) {
    return CANCELLED;
  }

  const tectonicPath = resolveTectonicPath();
  if (!tectonicPath) {
    return { ok: false, status: 500, error: "Tectonic compiler binary is not available." };
  }

  await seedCompilerCache();
  if (signal.aborted) {
    return CANCELLED;
  }

  const jobDir = await mkdtemp(path.join(tmpdir(), "latex-viewer-"));
  const texPath = path.join(jobDir, "document.tex");
  const pdfPath = path.join(jobDir, "document.pdf");

  try {
    await writeFile(texPath, compilerSource, "utf8");
    const result = await runTectonic(tectonicPath, texPath, jobDir, signal);

    if (signal.aborted) {
      return CANCELLED;
    }

    if (result.timedOut) {
      return {
        ok: false,
        status: 504,
        error: `Compilation took longer than ${COMPILE_TIMEOUT_MS / 1000} seconds and was stopped.`,
        log: compactLog(result.stderr || result.stdout || ""),
      };
    }

    if (result.code !== 0) {
      return {
        ok: false,
        status: 422,
        error: "LaTeX compilation failed.",
        log: withHint(compactLog(result.stderr || result.stdout || result.error || "")),
      };
    }

    return { ok: true, pdf: await readFile(pdfPath), cached: false };
  } catch (error) {
    return {
      ok: false,
      status: 500,
      error: "Unable to compile LaTeX.",
      log: error instanceof Error ? error.message : String(error),
    };
  } finally {
    await rm(jobDir, { force: true, recursive: true });
  }
}

function runTectonic(tectonicPath: string, texPath: string, outDir: string, signal: AbortSignal) {
  return new Promise<{ code: number; timedOut: boolean; stdout: string; stderr: string; error?: string }>((resolve) => {
    const child = execFile(
      tectonicPath,
      // No forced --reruns: Tectonic reruns adaptively, so simple documents (resumes) finish in
      // one pass while cross-references still resolve. --untrusted keeps shell-escape/\write18 off.
      [texPath, "--outdir", outDir, "--untrusted", "--chatter", "minimal"],
      {
        cwd: outDir,
        env: compilerEnv,
        maxBuffer: 4 * 1024 * 1024,
        timeout: COMPILE_TIMEOUT_MS,
        killSignal: "SIGKILL",
        signal,
      },
      (error, stdout, stderr) => {
        resolve({
          code: typeof error?.code === "number" ? error.code : error ? 1 : 0,
          timedOut: Boolean(error?.killed),
          error: error?.message,
          stdout,
          stderr,
        });
      },
    );

    child.stdin?.end();
  });
}

let resolvedTectonicPath: string | null | undefined;

function resolveTectonicPath() {
  if (resolvedTectonicPath !== undefined) {
    return resolvedTectonicPath;
  }

  // vendor/bin holds the static Linux build installed for Vercel, so it only applies on Linux.
  const candidates = [
    process.env.TECTONIC_PATH,
    ...(process.platform === "linux"
      ? [path.join(process.cwd(), "vendor", "bin", "tectonic"), "/var/task/vendor/bin/tectonic"]
      : []),
  ];

  for (const candidate of candidates) {
    if (candidate && existsSync(/*turbopackIgnore: true*/ candidate)) {
      resolvedTectonicPath = candidate;
      return candidate;
    }
  }

  // Local development falls back to the platform binary shipped by node-latex-compiler, then PATH.
  try {
    const require = createRequire(import.meta.url);
    const { platformResolver } = require("node-latex-compiler") as {
      platformResolver: { resolveTectonicExecutable: (options?: { tectonicPath?: string }) => string | null };
    };
    resolvedTectonicPath = platformResolver.resolveTectonicExecutable({});
  } catch {
    resolvedTectonicPath = null;
  }

  return resolvedTectonicPath;
}

function remember(key: string, pdf: Buffer) {
  if (pdf.byteLength > CACHE_MAX_BYTES / 4) {
    return;
  }

  pdfCache.set(key, pdf);
  pdfCacheBytes += pdf.byteLength;

  while (pdfCache.size > CACHE_MAX_ENTRIES || pdfCacheBytes > CACHE_MAX_BYTES) {
    const oldest = pdfCache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    pdfCacheBytes -= pdfCache.get(oldest)?.byteLength ?? 0;
    pdfCache.delete(oldest);
  }
}

// The serverless image has no fontconfig setup; Tectonic warns about it on every run.
function compactLog(log: string) {
  return log
    .split("\n")
    .filter((line) => !line.startsWith("Fontconfig error"))
    .slice(-80)
    .join("\n")
    .trim();
}

// Explain the two features this hosted compiler cannot offer, since their raw errors are opaque.
function withHint(log: string) {
  if (/shell-?escape|\\write18|package minted error/i.test(log)) {
    return `${log}\n\nNote: shell-escape is disabled for security, so packages that run external programs (such as minted) cannot be used. Use the listings package for code instead.`.trim();
  }
  if (/running external tool biber|\bbiber\b/i.test(log)) {
    return `${log}\n\nNote: the biber backend is unavailable. Switch biblatex to backend=bibtex, or use classic \\bibliography with bibtex.`.trim();
  }
  return log;
}
