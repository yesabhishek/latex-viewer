# LaTeX Viewer

A fast, focused LaTeX editor with a live PDF preview. Write or drop in a `.tex` file and press `Cmd+S` to see the PDF.

Live at [latex-viewer-alpha.vercel.app](https://latex-viewer-alpha.vercel.app/).

## Features

- **Editor** built on CodeMirror 6: LaTeX highlighting, command and environment autocomplete, bracket matching, search, and multi-cursor editing.
- **Live PDF preview** rendered with pdf.js. Recompiles keep your scroll position, text is selectable, and links are clickable.
- **Errors in place.** Compiler errors underline the failing line, open a Problems panel with the full log, and keep the last good PDF on screen.
- **Instant repeats.** Builds are cached by content in the browser (and kept across reloads) and on the server, so undo, redo, reloads, and unchanged recompiles return immediately.
- **Text and Markdown views** extract clean output from the source for copying elsewhere. Markdown keeps math as `$...$` and `$$...$$`.
- **Command palette** (`Cmd+K` or `Ctrl+K`) for every action, plus `Cmd+S` to compile and `Cmd+O` to open a file.
- Resizable split, light and dark themes, a phone layout, and your work saved in this browser.

## Keyboard

| Action                | Shortcut                     |
| --------------------- | ---------------------------- |
| Command palette       | `Cmd+K` or `Cmd+Shift+P`     |
| Compile now           | `Cmd+S` or `Cmd+Enter`       |
| Open a .tex file      | `Cmd+O`                      |
| Find in source        | `Cmd+F`                      |
| Zoom the PDF          | `Ctrl` or `Cmd` + scroll     |

Use `Ctrl` in place of `Cmd` on Windows and Linux.

## Run locally

Requires Node.js 20.9 or newer.

```sh
npm install
npm run dev
```

Open http://localhost:3000. On macOS and Windows, `npm install` brings in a Tectonic binary for your platform through `node-latex-compiler`. You can also point `TECTONIC_PATH` at any Tectonic executable. The first compile downloads TeX packages and takes longer than the rest.

## Self-host

Run the full app, editor and compiler, on your own machine with no daily limits, billing pages, or license checks. Full guide: [/self-host](https://latex-viewer-alpha.vercel.app/self-host).

**Docker** (amd64 and arm64):

```sh
docker compose up -d   # then open http://localhost:3000
```

**Node.js 24**:

```sh
npm ci
npm run selfhost       # sets up Tectonic, warms the TeX cache, builds, and starts on http://localhost:3000
```

Both listen on this computer only by default. Put the app behind a reverse proxy with HTTPS and a login before sharing it: anyone who can reach it can run compiles.

Self-hosted mode is a build-time switch, `SELF_HOSTED=true` (the Dockerfile and `npm run selfhost` set it). Optional runtime settings:

| Variable                        | Self-hosted default | Cloud default | What it does                             |
| ------------------------------- | ------------------- | ------------- | ---------------------------------------- |
| `COMPILE_CONCURRENCY`           | 4                   | 2             | Compiles running at once per instance    |
| `COMPILE_TIMEOUT_SECONDS`       | 25                  | 25            | Stop a compile after this long           |
| `COMPILE_RATE_LIMIT_PER_MINUTE` | 60                  | 20            | Compiles each client may start a minute  |
| `TECTONIC_PATH`                 | bundled             | bundled       | Use your own Tectonic binary             |
| `PORT`, `HOST`                  | 3000, 127.0.0.1     |               | `npm run selfhost` only                  |

`.github/workflows/docker.yml` publishes a multi-arch image to `ghcr.io/<owner>/latex-viewer` when a `v*` tag is pushed. After the first one, make the package public in GitHub and set `dockerImage.published` to `true` in `src/lib/site.ts` so the guide shows the `docker run` command.

## Scripts

| Command             | What it does                       |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Start the dev server               |
| `npm run build`     | Production build                   |
| `npm run start`     | Serve the production build         |
| `npm run lint`      | ESLint                             |
| `npm run typecheck` | TypeScript, no emit                |
| `npm run selfhost`  | Set up, build, and start a self-hosted instance |

## How it works

- `src/app/api/compile/route.ts` accepts `POST` with `{ "source": "..." }` (or a plain text body) and returns `application/pdf`. Failures return JSON with `error` and `log`.
- `src/lib/server/tectonic.ts` runs Tectonic in a temporary folder, removes it afterwards, and keeps a small in-memory cache of recent PDFs. A compile is killed when every request waiting on it has been cancelled, and is stopped after 25 seconds.
- `src/lib/server/shims.ts` rewrites a few Overleaf and pdfTeX conventions, such as `fontawesome5`, `glyphtounicode`, and the biblatex `biber` backend (mapped onto the bundled `bibtex`), without shifting line numbers in error messages.
- `src/lib/server/guard.ts` rejects documents that read files by absolute path or parent-directory traversal (`\input{/etc/passwd}`, `\input{../x}`) before Tectonic runs. The viewer only ever compiles one self-contained document, so those references can only probe the server. Tectonic runs with `--untrusted`, which also disables shell-escape and `\write18` (so `minted` is unavailable; use `listings`).
- Nothing is stored on the server. Your source is saved only in this browser's local storage. Counters in Redis hold only one-way hashes of browser ids, IP addresses, and license keys.
- `next.config.ts` sends a Content-Security-Policy and other hardening headers on every response, and the compile route blocks cross-site callers, limits concurrent builds, and rate-limits each client.

## Staying inside the Vercel Hobby limits

`/api/compile` is the only function; every page and image is prerendered. Each compile is a few seconds of billed CPU, so the app avoids them wherever it can:

- **Daily allowance.** Free: each browser gets 10 compiles a day (`DAILY_COMPILE_LIMIT`), each IP address 30 (`DAILY_COMPILE_LIMIT_PER_IP`, so clearing cookies does not reset it), and all free users together share 60 a day (`DAILY_COMPILE_LIMIT_FREE_POOL`). Pro: 100 a day per license key (`DAILY_COMPILE_LIMIT_PRO`), outside the free pool. Only a compile that actually starts Tectonic counts: cached PDFs, repeats, and rejected documents are free. The status bar shows what is left, and at the limit the preview links to Pricing. Allowances reset at midnight UTC.
- **Why these numbers.** Hobby includes about 4 hours of active CPU a month and a compile costs roughly 2 to 5 seconds of it, so there is room for about 3,000 compiles a month. The free pool (60 a day, about 1,800 a month) keeps free use inside that however many people arrive and leaves roughly a third of the CPU for Pro subscribers. Raise the limits after moving to Vercel Pro.
- Compiling is manual by default (`Cmd+S` or Compile). Auto compile is opt-in from the status bar; it waits for a 1.5 second pause and skips documents with no `\end{document}` or a background tab. A build replaced by newer text is cancelled on the server.
- The starter document is compiled at deploy time and served as the static `public/starter.pdf`, so a first visit never runs the compiler.
- The last few PDFs are kept in the browser's Cache Storage, so a reload shows them without a request.
- The server runs at most two compiles per instance, rate-limits each client to 20 a minute, and stops any compile after 25 seconds (`maxDuration` is 30).

### Shared counters (recommended)

The daily counts are stored in Redis so every function instance sees the same numbers. Add the free **Upstash Redis** integration from the Vercel Marketplace and connect it to this project; it sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`), which the app reads automatically. Without them each instance counts in its own memory, which still caps usage but resets whenever an instance restarts.

## Plans and payments

Free and Pro plans are defined in `src/lib/plans.ts`: Free is $0 with every feature, and Pro is $5 a month or $39 a year for a higher daily allowance. [Dodo Payments](https://dodopayments.com) is the merchant of record: it hosts checkout, collects tax, sends invoices, and issues a license key with each subscription. There are no user accounts.

1. Checkout: the Pricing page links to Dodo static payment links built from `DODO_PRODUCT_ID_MONTHLY` and `DODO_PRODUCT_ID_YEARLY`. Until those are set, the Pro button becomes a waitlist email link, so the page is safe to show during Dodo's verification.
2. Activation: Dodo redirects the buyer to `/activate?license_key=...`. The page posts the key to `/api/license`, which checks it with Dodo's public `POST /licenses/validate` and stores it in an HttpOnly cookie scoped to `/api`. Pasting the key from the receipt email does the same in any other browser.
3. Entitlement: `/api/compile` reads the cookie, re-checks the key with Dodo at most every 6 hours (cached in Redis), and counts against the Pro allowance. Dodo stops validating a key when its subscription is cancelled, expires, or goes on hold, so Pro turns off by itself; no webhook is needed.

Setup in the Dodo dashboard:

- Create two subscription products, $5 monthly and $39 yearly, and turn on **license keys** for both with no expiry (validity then follows the subscription).
- Set the Vercel environment variables from `.env.example`: `DODO_PAYMENTS_ENVIRONMENT` (`test_mode` or `live_mode`) and the two product ids. Redeploy, because the Pricing page is prerendered.
- For business verification, Dodo checks that pricing, terms, privacy, refund policy, and a contact route are public. They are at `/pricing`, `/terms`, `/privacy`, `/refund`, and `/contact`, linked from every page footer and the editor's status bar. Review the policy text (refund window, governing law) before submitting.

## Deploy on Vercel

`vercel.json` sets the framework to Next.js and runs two scripts after `npm install`:

- `scripts/install-vercel-tectonic.mjs` downloads a static Linux Tectonic build into `vendor/bin`.
- `scripts/warm-tectonic-cache.mjs` compiles a few representative documents so the TeX packages and the LaTeX format file land in `node_modules/.cache/tectonic`. Vercel restores that folder between builds, so only the first build waits on the downloads. It also writes the starter document's PDF to `public/starter.pdf`.

`next.config.ts` includes the binary and the warmed cache in the compile function. On a cold start the function copies the cache into `/tmp`, so the first compile skips most downloads.

## License

MIT. Use it, fork it, and adapt it freely.
