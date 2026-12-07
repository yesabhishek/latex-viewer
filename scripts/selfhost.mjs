// Runs LaTeX Viewer on your own machine without Docker.
//
//   npm ci
//   npm run selfhost            # set up the compiler (first time), build, and start
//
// Or one step at a time: `npm run selfhost -- setup`, `-- build`, `-- start`.
// Options (environment variables): PORT (default 3000), HOST (default 127.0.0.1, this computer
// only; use 0.0.0.0 to share on your network behind authentication), TECTONIC_PATH to use a
// Tectonic you installed yourself, plus the COMPILE_* tuning variables from the README.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const rootDir = process.cwd();
const cacheDir = path.join(rootDir, "node_modules", ".cache", "tectonic");
const buildMarker = path.join(rootDir, ".next", "BUILD_ID");
const step = process.argv[2] ?? "all";

if (!["all", "setup", "build", "start"].includes(step)) {
  fail(`Unknown step "${step}". Use setup, build, start, or nothing for all three.`);
}

if (step === "all" || step === "setup") {
  setup();
}
if (step === "all" || step === "build") {
  build();
}
if (step === "all" || step === "start") {
  start();
}

function setup() {
  if (process.platform === "linux" && !process.env.TECTONIC_PATH) {
    run(process.execPath, [path.join("scripts", "install-vercel-tectonic.mjs")]);
  }
  const tectonic = tectonicPath();
  if (!tectonic) {
    fail("Could not find Tectonic. Install it (https://tectonic-typesetting.github.io) and set TECTONIC_PATH.");
  }
  if (step === "all" && existsSync(cacheDir) && existsSync(path.join(rootDir, "public", "starter.pdf"))) {
    console.log("Compiler cache already warm.");
    return;
  }
  // Pre-fetches common TeX packages so the first compiles are quick, and renders the starter PDF.
  run(process.execPath, [path.join("scripts", "warm-tectonic-cache.mjs")], { TECTONIC_PATH: tectonic });
}

function build() {
  run(process.execPath, [nextBin(), "build"], { SELF_HOSTED: "true", NEXT_TELEMETRY_DISABLED: "1" });
}

function start() {
  if (!existsSync(buildMarker)) {
    fail("No build found. Run `npm run selfhost -- build` first.");
  }
  const port = process.env.PORT ?? "3000";
  const host = process.env.HOST ?? "127.0.0.1";
  const tectonic = tectonicPath();
  console.log(`\nLaTeX Viewer is running at http://${host === "0.0.0.0" ? "localhost" : host}:${port}\n`);
  run(process.execPath, [nextBin(), "start", "--port", port, "--hostname", host], {
    SELF_HOSTED: "true",
    NEXT_TELEMETRY_DISABLED: "1",
    // Use the cache warmed during setup.
    XDG_CACHE_HOME: cacheDir,
    ...(tectonic ? { TECTONIC_PATH: tectonic } : {}),
  });
}

function tectonicPath() {
  if (process.env.TECTONIC_PATH) {
    return process.env.TECTONIC_PATH;
  }
  const vendored = path.join(rootDir, "vendor", "bin", "tectonic");
  if (process.platform === "linux" && existsSync(vendored)) {
    return vendored;
  }
  try {
    const require = createRequire(import.meta.url);
    return require("node-latex-compiler").platformResolver.resolveTectonicExecutable({}) ?? null;
  } catch {
    return null;
  }
}

function nextBin() {
  return path.join(rootDir, "node_modules", "next", "dist", "bin", "next");
}

function run(command, args, env = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
