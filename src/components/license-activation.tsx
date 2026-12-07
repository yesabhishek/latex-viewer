"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, LoaderCircle } from "lucide-react";

import { writeStored } from "@/lib/client";

type State =
  | { kind: "loading" }
  | { kind: "pro"; justActivated: boolean }
  | { kind: "free"; error: string | null; paymentFailed: boolean };

const PLAN_KEY = "lv:plan";

export function LicenseActivation({ contactEmail }: { contactEmail: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;

    // Dodo returns buyers here with ?license_key=...&status=...; read them, then drop them from
    // the address bar and history so the key is not left lying around.
    const params = new URLSearchParams(window.location.search);
    const fromCheckout = params.get("license_key")?.split(",")[0]?.trim() ?? "";
    const paymentFailed = params.get("status") === "failed";
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    if (fromCheckout) {
      void activate(fromCheckout, true);
      return;
    }

    void fetch("/api/license", { cache: "no-store" })
      .then((response) => response.json() as Promise<{ plan?: string }>)
      .then((body) => {
        const pro = body.plan === "pro";
        writeStored(PLAN_KEY, pro ? "pro" : null);
        setState(pro ? { kind: "pro", justActivated: false } : { kind: "free", error: null, paymentFailed });
      })
      .catch(() => setState({ kind: "free", error: null, paymentFailed }));
  }, []);

  async function activate(licenseKey: string, fromCheckout = false) {
    setBusy(true);
    try {
      const response = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey }),
      });
      const body = (await response.json().catch(() => ({}))) as { plan?: string; error?: string };
      if (response.ok && body.plan === "pro") {
        writeStored(PLAN_KEY, "pro");
        setKey("");
        setState({ kind: "pro", justActivated: true });
      } else {
        if (fromCheckout) {
          setKey(licenseKey);
        }
        setState({ kind: "free", error: body.error ?? "Could not activate this key.", paymentFailed: false });
      }
    } catch {
      setState({ kind: "free", error: "Could not reach the server. Check your connection and try again.", paymentFailed: false });
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    setBusy(true);
    try {
      await fetch("/api/license", { method: "DELETE" });
    } finally {
      writeStored(PLAN_KEY, null);
      setBusy(false);
      setState({ kind: "free", error: null, paymentFailed: false });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (key.trim()) {
      void activate(key.trim());
    }
  }

  if (state.kind === "loading") {
    return (
      <div className="license-card" aria-busy="true">
        <p className="license-status">
          <LoaderCircle size={16} className="spin" aria-hidden="true" />
          Checking your plan…
        </p>
      </div>
    );
  }

  if (state.kind === "pro") {
    return (
      <div className="license-card">
        <p className="license-status is-pro">
          <CircleCheck size={18} aria-hidden="true" />
          {state.justActivated ? "Pro is now active in this browser" : "Pro is active in this browser"}
        </p>
        <h1>{state.justActivated ? "Thanks for subscribing" : "Your Pro license"}</h1>
        <p>
          Your daily allowance is raised and you are not affected by the free-tier cap. To use Pro in another browser, enter the
          license key from your Dodo Payments receipt email there. Manage or cancel the subscription from that same email.
        </p>
        <div className="license-actions">
          <Link className="button primary" href="/">
            Open the editor
          </Link>
          <button type="button" className="button" onClick={() => void deactivate()} disabled={busy}>
            Remove from this browser
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="license-card">
      <h1>Activate Pro</h1>
      {state.paymentFailed ? (
        <p className="license-error">The payment did not go through, so you have not been charged. You can try checkout again.</p>
      ) : null}
      <p>
        Paste the license key from your Dodo Payments receipt email to turn on Pro in this browser. No account needed.
      </p>
      <form className="license-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="license-key">
          License key
        </label>
        <input
          id="license-key"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="License key"
          autoComplete="off"
          spellCheck={false}
          required
        />
        <button type="submit" className="button primary" disabled={busy || !key.trim()}>
          {busy ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : null}
          Activate
        </button>
      </form>
      {state.error ? <p className="license-error">{state.error}</p> : null}
      <div className="license-actions">
        <Link className="button" href="/pricing">
          See Pro plans
        </Link>
        <a className="button" href={`mailto:${contactEmail}?subject=${encodeURIComponent("LaTeX Viewer license key")}`}>
          Lost your key?
        </a>
      </div>
    </div>
  );
}
