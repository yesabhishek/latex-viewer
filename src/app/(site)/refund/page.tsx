import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_UPDATED, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Refund and Cancellation Policy | ${siteConfig.name}`,
  description: `How to cancel ${siteConfig.name} Pro and when you can get a refund.`,
  alternates: { canonical: "/refund" },
};

export default function RefundPage() {
  const email = siteConfig.contactEmail;
  return (
    <article className="doc">
      <p className="doc-eyebrow">Legal</p>
      <h1>Refund and Cancellation Policy</h1>
      <p className="doc-meta">Last updated {LEGAL_UPDATED}</p>

      <div className="doc-summary">
        <ul>
          <li>Cancel anytime. Pro stays on until the end of the period you paid for.</li>
          <li>Your first payment, monthly or yearly, is fully refundable within 14 days.</li>
          <li>Yearly renewals are fully refundable within 14 days of the renewal date.</li>
        </ul>
      </div>

      <h2>Cancelling</h2>
      <p>
        Cancel from the subscription link in your Dodo Payments receipt email, or email{" "}
        <a href={`mailto:${email}?subject=${encodeURIComponent("Cancel LaTeX Viewer Pro")}`}>{email}</a> from the address you
        subscribed with and we will cancel it for you. You will not be charged again. Pro keeps working until the end of the current
        billing period, then the license key stops unlocking Pro and you return to the free plan. Your documents are unaffected,
        because they live in your browser.
      </p>

      <h2>Refunds</h2>
      <ul>
        <li>
          <strong>First purchase</strong>: if Pro is not right for you, ask within 14 days of your first payment for a full refund,
          no questions asked.
        </li>
        <li>
          <strong>Yearly renewals</strong>: ask within 14 days of the renewal charge for a full refund.
        </li>
        <li>
          <strong>Monthly renewals</strong>: not refunded, but you can cancel at any time to stop the next one.
        </li>
        <li>
          <strong>Service problems</strong>: if Pro was unavailable or did not work as described and we could not fix it, we will
          refund the affected period whenever you ask.
        </li>
        <li>
          <strong>Duplicate or accidental charges</strong>: always refunded in full.
        </li>
      </ul>
      <p>
        A refund ends the subscription and turns Pro off. We may decline repeated refund requests from the same person or refunds
        for keys that were shared or misused in breach of the <Link href="/terms">Terms of Service</Link>. Nothing in this policy
        limits a right you have under consumer law where you live.
      </p>

      <h2>How to ask</h2>
      <p>
        Email <a href={`mailto:${email}?subject=${encodeURIComponent("LaTeX Viewer refund request")}`}>{email}</a> with the email
        address used at checkout and, if you have it, the payment or order id from your receipt. We reply within 2 business days.
      </p>
      <p>
        Refunds are issued by Dodo Payments, our merchant of record, to the original payment method. They usually appear within 5 to
        10 business days, depending on your bank. Taxes collected on the payment are refunded with it.
      </p>
    </article>
  );
}
