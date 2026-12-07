"use client";

import { useSyncExternalStore } from "react";

import type { CursorInfo } from "@/components/latex-editor";
import { createStore, formatDuration } from "@/lib/client";
import { isSelfHosted } from "@/lib/deployment";
import { siteConfig } from "@/lib/site";

export const cursorStore = createStore<CursorInfo>({ line: 1, column: 1, selected: 0, chars: 0, lines: 1 });

export type BuildSummary =
  | { state: "idle" }
  | { state: "compiling" }
  | { state: "success"; ms: number; cached: boolean; pages: number }
  | { state: "error"; line: number | null };

type StatusBarProps = {
  summary: BuildSummary;
  words: number;
  autoCompile: boolean;
  quota: { remaining: number; limit: number } | null;
  plan: "free" | "pro";
  onToggleAuto: () => void;
  onShowProblem: () => void;
};

export function StatusBar({ summary, words, autoCompile, quota, plan, onToggleAuto, onShowProblem }: StatusBarProps) {
  const cursor = useSyncExternalStore(cursorStore.subscribe, cursorStore.get, cursorStore.get);

  return (
    <footer className="status-bar">
      <div className="status-group">
        {summary.state === "error" ? (
          <button type="button" className="status-item status-build is-error" onClick={onShowProblem}>
            <span className="status-dot" />
            Build failed{summary.line ? ` on line ${summary.line}` : ""}
          </button>
        ) : (
          <span className={`status-item status-build is-${summary.state}`}>
            <span className="status-dot" />
            {summary.state === "idle"
              ? "Ready"
              : summary.state === "compiling"
                ? "Compiling"
                : `${summary.cached ? "Cached" : `Compiled in ${formatDuration(summary.ms)}`}${
                    summary.pages ? ` · ${summary.pages} ${summary.pages === 1 ? "page" : "pages"}` : ""
                  }`}
          </span>
        )}
        {isSelfHosted ? null : (
          <nav className="status-links hide-sm" aria-label="Site">
            <a className="status-item" href="/pricing">
              Pricing
            </a>
            <a className="status-item" href="/privacy">
              Privacy
            </a>
            <a className="status-item" href="/terms">
              Terms
            </a>
            <a className="status-item" href="/contact">
              Contact
            </a>
          </nav>
        )}
      </div>
      <div className="status-group">
        <span className="status-item">
          Ln {cursor.line}, Col {cursor.column}
          {cursor.selected ? ` (${cursor.selected.toLocaleString()} selected)` : ""}
        </span>
        {quota ? (
          <span className="status-item" title="Compiles left today. Cached and repeated builds are free.">
            {quota.remaining > 0 ? `${quota.remaining}${quota.limit ? `/${quota.limit}` : ""} compiles left today` : "No compiles left today"}
          </span>
        ) : null}
        <span className="status-item hide-sm">{words.toLocaleString()} words</span>
        <span className="status-item hide-sm">{cursor.chars.toLocaleString()} chars</span>
        <button
          type="button"
          className="status-item status-toggle"
          onClick={onToggleAuto}
          aria-pressed={autoCompile}
          title="Rebuild the PDF automatically as you type. Each rebuild spends one of today's compiles."
        >
          <span className={`status-switch ${autoCompile ? "is-on" : ""}`} aria-hidden="true" />
          Auto
        </button>
        {isSelfHosted ? (
          <a className="status-item hide-sm" href={siteConfig.repo} target="_blank" rel="noopener noreferrer" title="Running on your own machine">
            Self-hosted
          </a>
        ) : plan === "pro" ? (
          <a className="status-item status-plan is-pro" href="/activate" title="Pro is on in this browser. Manage your license.">
            Pro
          </a>
        ) : (
          <a className="status-item status-plan" href="/pricing" title="Pro: more compiles every day, from $5 a month">
            Upgrade
          </a>
        )}
      </div>
    </footer>
  );
}
