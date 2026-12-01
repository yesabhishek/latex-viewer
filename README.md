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

## Scripts

| Command             | What it does                       |
| ------------------- | ---------------------------------- |
| `npm run dev`       | Start the dev server               |
| `npm run build`     | Production build                   |
| `npm run start`     | Serve the production build         |
| `npm run lint`      | ESLint                             |
| `npm run typecheck` | TypeScript, no emit                |

## How it works

- `src/app/api/compile/route.ts` accepts `POST` with `{ "source": "..." }` (or a plain text body) and returns `application/pdf`. Failures return JSON with `error` and `log`.
- `src/lib/server/tectonic.ts` runs Tectonic in a temporary folder, removes it afterwards, and keeps a small in-memory cache of recent PDFs. A compile is killed when every request waiting on it has been cancelled, and is stopped after 25 seconds.
- `src/lib/server/shims.ts` rewrites a few Overleaf and pdfTeX conventions, such as `fontawesome5`, `glyphtounicode`, and the biblatex `biber` backend (mapped onto the bundled `bibtex`), without shifting line numbers in error messages.
- `src/lib/server/guard.ts` rejects documents that read files by absolute path or parent-directory traversal (`\input{/etc/passwd}`, `\input{../x}`) before Tectonic runs. The viewer only ever compiles one self-contained document, so those references can only probe the server. Tectonic runs with `--untrusted`, which also disables shell-escape and `\write18` (so `minted` is unavailable; use `listings`).
- Nothing is stored on the server. Your source is saved only in this browser's local storage.
- `next.config.ts` sends a Content-Security-Policy and other hardening headers on every response, and the compile route blocks cross-site callers, limits concurrent builds, and rate-limits each client.

## Staying inside the Vercel Hobby limits

`/api/compile` is the only function; every page and image is prerendered. Each compile is a few seconds of billed CPU, so the app avoids them wherever it can:

- **Daily allowance.** Each browser gets 10 compiles a day (`DAILY_COMPILE_LIMIT`), and each IP address 30 (`DAILY_COMPILE_LIMIT_PER_IP`, so clearing cookies does not reset it). Only a compile that actually starts Tectonic counts: cached PDFs, repeats, and rejected documents are free. The status bar shows what is left, and at the limit the preview offers a link to email the maintainer for more. The allowance resets at midnight UTC.
- Compiling is manual by default (`Cmd+S` or Compile). Auto compile is opt-in from the status bar; it waits for a 1.5 second pause and skips documents with no `\end{document}` or a background tab. A build replaced by newer text is cancelled on the server.
- The starter document is compiled at deploy time and served as the static `public/starter.pdf`, so a first visit never runs the compiler.
- The last few PDFs are kept in the browser's Cache Storage, so a reload shows them without a request.
- The server runs at most two compiles per instance, rate-limits each client to 20 a minute, and stops any compile after 25 seconds (`maxDuration` is 30).

### Shared counters (recommended)

The daily counts are stored in Redis so every function instance sees the same numbers. Add the free **Upstash Redis** integration from the Vercel Marketplace and connect it to this project; it sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` and `KV_REST_API_TOKEN`), which the app reads automatically. Without them each instance counts in its own memory, which still caps usage but resets whenever an instance restarts.

## Deploy on Vercel

`vercel.json` sets the framework to Next.js and runs two scripts after `npm install`:

- `scripts/install-vercel-tectonic.mjs` downloads a static Linux Tectonic build into `vendor/bin`.
- `scripts/warm-tectonic-cache.mjs` compiles a few representative documents so the TeX packages and the LaTeX format file land in `node_modules/.cache/tectonic`. Vercel restores that folder between builds, so only the first build waits on the downloads. It also writes the starter document's PDF to `public/starter.pdf`.

`next.config.ts` includes the binary and the warmed cache in the compile function. On a cold start the function copies the cache into `/tmp`, so the first compile skips most downloads.

## License

MIT. Use it, fork it, and adapt it freely.
