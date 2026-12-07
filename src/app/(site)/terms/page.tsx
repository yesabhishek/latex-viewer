import type { Metadata } from "next";
import Link from "next/link";

import { LIMITS, PRICES } from "@/lib/plans";
import { LEGAL_UPDATED, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Terms of Service | ${siteConfig.name}`,
  description: `The terms for using ${siteConfig.name} and its Pro subscription.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const email = siteConfig.contactEmail;
  return (
    <article className="doc">
      <p className="doc-eyebrow">Legal</p>
      <h1>Terms of Service</h1>
      <p className="doc-meta">Last updated {LEGAL_UPDATED}</p>

      <p>
        These terms govern your use of {siteConfig.name} at <a href={siteConfig.url}>{siteConfig.url.replace(/^https:\/\//, "")}</a>{" "}
        (the &ldquo;Service&rdquo;), operated by {siteConfig.author.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using the Service or
        buying a subscription you agree to them. If you do not agree, do not use the Service.
      </p>

      <h2>1. The Service</h2>
      <p>
        {siteConfig.name} is an online LaTeX editor that compiles LaTeX source into PDF on our servers and shows a preview in your
        browser. It is offered on a free plan and a paid Pro plan. Your documents are stored in your own browser; we do not provide
        cloud storage or backups, so keep your own copies of anything important.
      </p>

      <h2>2. Plans and fair use</h2>
      <ul>
        <li>
          <strong>Free</strong>: {LIMITS.free} compiles a day per browser, subject to a per-network limit and a daily cap shared by
          all free users. When the shared cap is reached, free compiles pause until the next day.
        </li>
        <li>
          <strong>Pro</strong>: {LIMITS.pro} compiles a day per license key, not subject to the shared free cap.
        </li>
        <li>Allowances reset at midnight UTC. Cached and repeated builds do not count.</li>
        <li>
          Each compile is limited in time and size (currently about 25 seconds and 512 KB of source) and runs without shell access.
          Some packages that need external programs, such as <code>minted</code>, are not available.
        </li>
      </ul>
      <p>
        We may adjust limits to keep the Service reliable. We will not reduce the Pro allowance during a period you have already
        paid for without offering a prorated refund.
      </p>

      <h2>3. Subscriptions and billing</h2>
      <ul>
        <li>
          Pro costs {PRICES.monthly.label} per month or {PRICES.yearly.label} per year (US dollars), plus any tax calculated at
          checkout. Prices are shown on the <Link href="/pricing">pricing page</Link>.
        </li>
        <li>
          Orders are processed by <strong>Dodo Payments</strong>, which acts as the merchant of record and reseller. Dodo Payments
          handles payment, invoicing, sales tax and VAT, and payment-related customer service. Your purchase is also subject to
          Dodo Payments&rsquo; own terms, and the charge may appear on your statement under its name.
        </li>
        <li>
          Subscriptions <strong>renew automatically</strong> at the end of each billing period at the then-current price until you
          cancel. We will tell you at least 30 days before any price change takes effect for your subscription.
        </li>
        <li>
          After payment you receive a license key. It unlocks Pro in any browser where you enter it, for your own use. Do not
          share or resell it; the daily allowance is counted per key.
        </li>
        <li>If a renewal payment fails, Pro may be paused until payment succeeds.</li>
      </ul>

      <h2>4. Cancellation and refunds</h2>
      <p>
        You can cancel at any time from the link in your Dodo Payments receipt email, or by emailing{" "}
        <a href={`mailto:${email}`}>{email}</a>. Cancellation stops future renewals; Pro stays active until the end of the period
        you already paid for. Refunds are covered by our <Link href="/refund">Refund Policy</Link>.
      </p>

      <h2>5. Your content</h2>
      <p>
        You keep all rights to the documents you write. You give us only the permission needed to compile them and return the
        result to you. We do not use your documents for any other purpose, including training models. You are responsible for
        having the right to use what you compile.
      </p>

      <h2>6. Acceptable use</h2>
      <p>Do not:</p>
      <ul>
        <li>attempt to read files on, attack, overload, or gain access to our systems, or bypass limits or security measures;</li>
        <li>use the compile endpoint as a backend for another product, or automate requests beyond normal personal use;</li>
        <li>compile or distribute content that is unlawful, infringing, or harmful;</li>
        <li>resell, sublicense, or share license keys.</li>
      </ul>
      <p>We may suspend free access or a license key that breaks these rules. For a paid key we will contact you first where we can.</p>

      <h2>7. Open source</h2>
      <p>
        The source code of {siteConfig.name} is published under the MIT License at{" "}
        <a href={siteConfig.repo} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        . That license covers the code; these terms cover the hosted Service and the Pro subscription. You may run your own copy
        (see the <Link href="/self-host">self-hosting guide</Link>) without a subscription; a self-hosted instance is operated by
        you, not us, and these terms and our Privacy Policy do not apply to it.
      </p>

      <h2>8. Availability and changes</h2>
      <p>
        We work to keep the Service available but do not guarantee it will be uninterrupted or error-free, and we may change or
        discontinue features. If we discontinue Pro, we will refund the unused portion of any prepaid period.
      </p>

      <h2>9. Disclaimer</h2>
      <p>
        The Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, express or
        implied, including fitness for a particular purpose and non-infringement, to the extent the law allows. Check compiled
        output before relying on it.
      </p>

      <h2>10. Limitation of liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect, incidental, special, consequential, or punitive damages, or
        for lost data, profits, or revenue. Our total liability for any claim is limited to the amount you paid us in the 12 months
        before the claim. Nothing here limits liability that cannot be limited by law, or your rights as a consumer.
      </p>

      <h2>11. Governing law</h2>
      <p>
        These terms are governed by the laws of India, without regard to conflict-of-law rules, and disputes are subject to the
        courts of India. If you are a consumer, you also keep any mandatory protections of the country where you live.
      </p>

      <h2>12. Changes to these terms</h2>
      <p>
        We may update these terms and will revise the date above. Material changes affecting Pro subscribers will be emailed at
        least 14 days in advance. Continuing to use the Service after changes take effect means you accept them.
      </p>

      <h2>13. Contact</h2>
      <p>
        <a href={`mailto:${email}`}>{email}</a>. See also our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </article>
  );
}
