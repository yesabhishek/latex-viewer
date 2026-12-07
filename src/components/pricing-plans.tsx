"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

type Period = "monthly" | "yearly";

type PlanCard = {
  name: string;
  tagline: string;
  features: readonly string[];
};

type PricingPlansProps = {
  free: PlanCard;
  pro: PlanCard;
  selfHost: PlanCard;
  prices: Record<Period, { label: string; period: string; note: string }>;
  checkout: Record<Period, string | null>;
  contactEmail: string;
};

export function PricingPlans({ free, pro, selfHost, prices, checkout, contactEmail }: PricingPlansProps) {
  const [period, setPeriod] = useState<Period>("yearly");
  const price = prices[period];
  const href = checkout[period];

  return (
    <>
      <div className="billing-toggle">
        <div className="segmented" role="group" aria-label="Billing period">
          <button type="button" className={period === "monthly" ? "is-active" : ""} aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>
            Monthly
          </button>
          <button type="button" className={period === "yearly" ? "is-active" : ""} aria-pressed={period === "yearly"} onClick={() => setPeriod("yearly")}>
            Yearly
            <span className="billing-save">Save 35%</span>
          </button>
        </div>
      </div>

      <div className="plans">
        <section className="plan" aria-labelledby="plan-free">
          <h2 className="plan-name" id="plan-free">
            {free.name}
          </h2>
          <p className="plan-tagline">{free.tagline}</p>
          <p className="plan-price">
            <strong>$0</strong>
            <span>forever</span>
          </p>
          <p className="plan-note">No account or card needed.</p>
          <Link className="button" href="/">
            Open the editor
          </Link>
          <Features items={free.features} />
        </section>

        <section className="plan is-featured" aria-labelledby="plan-pro">
          <h2 className="plan-name" id="plan-pro">
            {pro.name}
            <span className="plan-badge">Recommended</span>
          </h2>
          <p className="plan-tagline">{pro.tagline}</p>
          <p className="plan-price">
            <strong>{price.label}</strong>
            <span>/ {price.period}</span>
          </p>
          <p className="plan-note">{price.note}</p>
          {href ? (
            <a className="button primary" href={href}>
              Upgrade to Pro
            </a>
          ) : (
            <a className="button primary" href={`mailto:${contactEmail}?subject=${encodeURIComponent("LaTeX Viewer Pro")}`}>
              Join the Pro waitlist
            </a>
          )}
          <Features items={pro.features} />
        </section>

        <section className="plan" aria-labelledby="plan-self">
          <h2 className="plan-name" id="plan-self">
            {selfHost.name}
            <span className="plan-badge is-neutral">Open source</span>
          </h2>
          <p className="plan-tagline">{selfHost.tagline}</p>
          <p className="plan-price">
            <strong>$0</strong>
            <span>your hardware</span>
          </p>
          <p className="plan-note">MIT licensed. Docker or Node.js.</p>
          <Link className="button" href="/self-host">
            Self-hosting guide
          </Link>
          <Features items={selfHost.features} />
        </section>
      </div>
    </>
  );
}

function Features({ items }: { items: readonly string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>
          <Check size={15} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
