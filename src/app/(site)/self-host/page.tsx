import type { Metadata } from "next";
import Link from "next/link";

import { LIMITS, PRICES } from "@/lib/plans";
import { dockerImage, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Self-host ${siteConfig.name} with Docker or Node.js`,
  description: `Run ${siteConfig.name}, an open source online LaTeX editor, on your own machine or server with Docker or Node.js. Free, MIT licensed, no daily limits.`,
  alternates: { canonical: "/self-host" },
};

const repoDir = siteConfig.repo.split("/").pop() ?? "latex-viewer";

const settings = [
  { name: "PORT", value: "3000", text: "Port the server listens on." },
  { name: "HOST", value: "127.0.0.1", text: "Node.js only. Use 0.0.0.0 to accept connections from other machines." },
  { name: "COMPILE_CONCURRENCY", value: "4", text: "Compiles that may run at the same time. About one per CPU core." },
  { name: "COMPILE_TIMEOUT_SECONDS", value: "25", text: "A compile running longer than this is stopped." },
  { name: "COMPILE_RATE_LIMIT_PER_MINUTE", value: "60", text: "Compiles each client may start per minute." },
  { name: "TECTONIC_PATH", value: "bundled", text: "Use a Tectonic binary you installed yourself." },
];

const comparison = [
  { what: "Setup", cloud: "None: open a browser tab", self: "Docker or Node.js, about 10 minutes" },
  { what: "Daily compiles", cloud: `${LIMITS.free} free, ${LIMITS.pro} on Pro`, self: "Unlimited, bounded by your hardware" },
  { what: "Where documents go", cloud: "Our sandboxed compiler, never stored", self: "Never leave your machine or network" },
  { what: "Updates and security", cloud: "Handled for you", self: "You pull updates and secure the host" },
  { what: "Support", cloud: "Email support on Pro", self: "GitHub issues" },
  { what: "Price", cloud: `Free, or Pro from ${PRICES.monthly.label}/month`, self: "Free (MIT license)" },
];

export default function SelfHostPage() {
  return (
    <article className="doc">
      <p className="doc-eyebrow">Self-host</p>
      <h1>Run {siteConfig.name} yourself</h1>
      <p className="doc-meta">Free and open source under the MIT license. No account, license key, or daily limit.</p>

      <p>
        {siteConfig.name} is open source, so you can run the same editor and compiler on your laptop, a home server, or your team&rsquo;s
        infrastructure. A self-hosted instance has no daily allowance, no billing pages, and does not talk to our servers. Prefer not
        to manage it? The <Link href="/pricing">hosted cloud</Link> works in any browser with no setup.
      </p>

      <h2>What you need</h2>
      <ul>
        <li>
          <strong>Docker</strong> (Docker Desktop, OrbStack, or Docker Engine with Compose), or <strong>Node.js 24</strong> and Git.
        </li>
        <li>About 2 GB of free disk for the image or dependencies and the TeX package cache.</li>
        <li>Internet access the first time a document uses a package that is not cached yet. Tectonic downloads it once and keeps it.</li>
        <li>Linux (x86-64 or ARM64), macOS, or Windows. Docker images run on both Intel and ARM machines.</li>
      </ul>

      <h2 id="docker">Option 1: Docker Compose (recommended)</h2>
      <pre>
        <code>{`git clone ${siteConfig.repo}.git
cd ${repoDir}
docker compose up -d`}</code>
      </pre>
      <p>
        Open <code>http://localhost:3000</code>. The first build takes a few minutes while it downloads the compiler and pre-fetches
        common TeX packages. Stop it with <code>docker compose down</code>; downloaded packages stay in a Docker volume.
      </p>

      {dockerImage.published ? (
        <>
          <h3>Prebuilt image</h3>
          <p>Skip the build and pull the published image for amd64 or arm64:</p>
          <pre>
            <code>{`docker run -d --name latex-viewer --restart unless-stopped \\
  -p 127.0.0.1:3000:3000 \\
  -v latex-viewer-cache:/app/.cache \\
  ${dockerImage.name}:latest`}</code>
          </pre>
        </>
      ) : null}

      <h2 id="node">Option 2: Node.js</h2>
      <pre>
        <code>{`git clone ${siteConfig.repo}.git
cd ${repoDir}
npm ci
npm run selfhost`}</code>
      </pre>
      <p>
        <code>npm run selfhost</code> sets up the compiler (on Linux it downloads a static Tectonic build; macOS and Windows get one
        from npm), warms the package cache, builds the app in self-hosted mode, and starts it at <code>http://localhost:3000</code>.
        Later starts only need <code>npm run selfhost -- start</code>.
      </p>

      <h2 id="configuration">Configuration</h2>
      <p>
        Set these as environment variables, in <code>compose.yaml</code> under <code>environment</code> or before{" "}
        <code>npm run selfhost</code>. All are optional.
      </p>
      <div className="doc-table-wrap">
        <table className="doc-table">
          <thead>
            <tr>
              <th scope="col">Variable</th>
              <th scope="col">Default</th>
              <th scope="col">What it does</th>
            </tr>
          </thead>
          <tbody>
            {settings.map((setting) => (
              <tr key={setting.name}>
                <td>
                  <code>{setting.name}</code>
                </td>
                <td>{setting.value}</td>
                <td>{setting.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 id="updating">Updating</h2>
      <pre>
        <code>{`git pull
docker compose up -d --build        # Docker
npm ci && npm run selfhost -- build # Node.js, then start it again`}</code>
      </pre>

      <h2 id="security">Keeping it secure</h2>
      <p className="doc-note">
        Anyone who can reach your instance can run the compiler on your machine. Both setups listen only on this computer by default.
      </p>
      <ul>
        <li>
          To share it with others, put it behind a reverse proxy (Caddy, nginx, Traefik) with HTTPS and a login, rather than exposing
          port 3000 directly.
        </li>
        <li>
          Compiles already run with Tectonic&rsquo;s untrusted mode (no shell escape), in a temporary folder that is deleted afterwards,
          with file paths outside it blocked. The Docker image runs as a non-root user.
        </li>
        <li>Update regularly to pick up security fixes.</li>
      </ul>

      <h2 id="compare">Self-host or cloud?</h2>
      <div className="doc-table-wrap">
        <table className="doc-table">
          <thead>
            <tr>
              <th scope="col" />
              <th scope="col">Cloud</th>
              <th scope="col">Self-hosted</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => (
              <tr key={row.what}>
                <td>{row.what}</td>
                <td>{row.cloud}</td>
                <td>{row.self}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>License and support</h2>
      <p>
        The code is MIT licensed: use, modify, and redistribute it, including commercially. You operate your own instance, so our{" "}
        <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link> cover only the hosted cloud. Questions and bug
        reports go to{" "}
        <a href={`${siteConfig.repo}/issues`} target="_blank" rel="noopener noreferrer">
          GitHub issues
        </a>
        .
      </p>
    </article>
  );
}
