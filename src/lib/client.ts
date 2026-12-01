export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string | null) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Storage can be unavailable in private windows; the app works without it.
  }
}

// cyrb53: fast, well distributed string hash used to key cached builds.
export function hashString(value: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    if (!document.execCommand("copy")) {
      throw new Error("Copy command failed.");
    }
  } finally {
    textarea.remove();
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isApplePlatform() {
  if (typeof navigator === "undefined") {
    return true;
  }
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform;
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function formatDuration(ms: number) {
  return ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`;
}

type Listener = () => void;

export function createStore<T>(initial: T) {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => state,
    set(next: T) {
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// Recent PDFs survive a reload in Cache Storage, so reopening the app with the same source
// shows the last build without asking the server to compile it again.
const BUILD_STORE = "lv-builds-v1";
const STORED_BUILDS = 4;

function buildUrl(hash: string) {
  return `/__builds/${hash}.pdf`;
}

export async function loadStoredBuild(hash: string): Promise<Blob | null> {
  try {
    if (typeof caches === "undefined") {
      return null;
    }
    const response = await (await caches.open(BUILD_STORE)).match(buildUrl(hash));
    return response ? await response.blob() : null;
  } catch {
    return null;
  }
}

export async function storeBuild(hash: string, blob: Blob) {
  try {
    if (typeof caches === "undefined") {
      return;
    }
    const cache = await caches.open(BUILD_STORE);
    await cache.put(buildUrl(hash), new Response(blob, { headers: { "Content-Type": "application/pdf" } }));
    // Keys come back in insertion order, so the oldest builds are first.
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - STORED_BUILDS)).map((key) => cache.delete(key)));
  } catch {
    // Storage is an optimization; quota or privacy-mode errors are fine to ignore.
  }
}
