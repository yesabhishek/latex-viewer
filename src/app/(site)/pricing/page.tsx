import type { Metadata } from "next";
import Link from "next/link";

import { PricingPlans } from "@/components/pricing-plans";
import { checkoutUrl } from "@/lib/billing";
import { LIMITS, PLANS, PRICES } from "@/lib/plans";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Pricing | ${siteConfig.name}`,
  description: `${siteConfig.name} is free to use with ${LIMITS.free} compiles a day. Pro is $5 a month or $39 a year for ${LIMITS.pro} compiles a day.`,
  alternates: { canonical: "/pricing" },
};

const faqs = [
  {
    q: "What counts as a compile?",
    a: "A compile is one run of the LaTeX compiler on our server. Reopening a document you already built, undoing back to an earlier version, and recompiling unchanged source are served from cache and are free. Allowances reset every day at midnight UTC.",
  },
  {
    q: "How do I turn Pro on after paying?",
    a: "Checkout returns you to this site with your license key, and Pro switches on in that browser right away. The key is also in your receipt email from Dodo Payments; paste it on the Activate page to use Pro in another browser.",
  },
  {
    q: "Do I need an account?",
    a: "No. The editor works without signing up, and your documents stay in your browser. Pro is tied to the license key from your purchase rather than an account.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Yes. Cancel from the link in your Dodo Payments receipt email, or ask us to cancel for you. Pro stays on until the end of the period you already paid for, and you will not be charged again.",
  },
  {
    q: "Do you offer refunds?",
    a: "Yes. Your first payment is fully refundable within 14 days. See the refund policy for the details.",
  },
  {
    q: "Should I self-host or use the cloud?",
    a: "Self-hosting is free and has no daily limits, but you install it, keep it updated, and secure it yourself; it needs Docker or Node.js and about 1 GB of disk for the TeX packages. The cloud is ready in a browser tab, sandboxed, kept up to date, and Pro comes with email support. A Pro subscription is not needed to self-host.",
  },
  {
    q: "Who handles the payment?",
    a: "Dodo Payments is our merchant of record. It runs checkout, takes the payment, handles sales tax and VAT, and sends your invoice. We never see your card details.",
  },
];

export default function PricingPage() {
  return (
    <>
      <div className="pricing-head">
        <p className="doc-eyebrow">Pricing</p>
        <h1>Use our secure cloud, or run it yourself.</h1>
        <p>
          The cloud needs no setup: compiles run in an isolated sandbox and nothing is stored on our servers. Free includes every
          feature, and Pro raises the daily allowance from {LIMITS.free} to {LIMITS.pro}. Prefer your own hardware? Self-host it for
          free.
        </p>
      </div>

      <PricingPlans
        free={PLANS.free}
        pro={PLANS.pro}
        selfHost={PLANS.selfHost}
        prices={PRICES}
        checkout={{ monthly: checkoutUrl("monthly"), yearly: checkoutUrl("yearly") }}
        contactEmail={siteConfig.contactEmail}
      />

      <p className="pricing-fine">
        Prices in US dollars. Applicable taxes are calculated at checkout. Subscriptions renew automatically until cancelled. By
        subscribing you agree to the <Link href="/terms">Terms of Service</Link> and <Link href="/refund">Refund Policy</Link>.
        Already subscribed? <Link href="/activate">Activate your license</Link>.
      </p>

      <section className="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions</h2>
        {faqs.map((faq) => (
          <details key={faq.q}>
            <summary>{faq.q}</summary>
            <p>{faq.a}</p>
          </details>
        ))}
      </section>
    </>
  );
}
