import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_UPDATED, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Privacy Policy | ${siteConfig.name}`,
  description: `What ${siteConfig.name} collects, why, how long it is kept, and who processes it.`,
  alternates: { canonical: "/privacy" },
};

// Each row describes something the code really does; keep it in step with
// src/app/api/compile/route.ts, src/lib/server/quota.ts, src/lib/server/license.ts, and the
// localStorage keys in src/components/workbench.tsx and hooks.ts.
const dataRows = [
  {
    what: "LaTeX source you compile",
    where: "Our server, only while compiling",
    why: "To turn your document into a PDF",
    kept: "Written to a temporary folder that is deleted when the compile ends. The finished PDF may stay in the server's memory for a short time so an identical compile returns instantly; it is gone when the server instance restarts, usually within minutes to hours. Never written to a database or log.",
  },
  {
    what: "Your documents and settings",
    where: "Your browser only (local storage and Cache Storage)",
    why: "To reopen your work, theme, layout, and your last few PDFs",
    kept: "Until you clear your browser's site data. We cannot read it.",
  },
  {
    what: "Anonymous browser id (cookie lv_id)",
    where: "Your browser; a one-way hash of it in our counter store",
    why: "To count compiles against the free daily allowance",
    kept: "Cookie: 1 year. Counter: deleted after 2 days. A random number that identifies nothing about you.",
  },
  {
    what: "IP address",
    where: "Server memory; a one-way hash of it in our counter store; our host's request logs",
    why: "Rate limiting and abuse prevention",
    kept: "Memory: about a minute. Hashed counter: deleted after 2 days. Host logs: per Vercel's short log retention.",
  },
  {
    what: "License key (cookie lv_license, Pro only)",
    where: "Your browser; a one-way hash of it in our counter store",
    why: "To recognise your Pro subscription and count its daily compiles",
    kept: "Cookie: 1 year, or until you deactivate it. Hashed key and its last check: deleted after 7 days without use.",
  },
  {
    what: "Name, email, billing address, payment method",
    where: "Dodo Payments, our merchant of record",
    why: "To take payment, issue invoices, collect tax, and prevent fraud",
    kept: "By Dodo Payments under its own privacy policy. We can see your name, email, country, and subscription history in its dashboard, and keep transaction records as long as tax and accounting law requires.",
  },
  {
    what: "Messages you send us",
    where: "Our email inbox",
    why: "To answer support and privacy requests",
    kept: "As long as needed to resolve the request, then deleted on request.",
  },
];

const processors = [
  { name: "Vercel Inc.", role: "Hosting and serverless functions (United States)", link: "https://vercel.com/legal/privacy-notice" },
  { name: "Upstash, Inc.", role: "Stores the hashed daily counters", link: "https://upstash.com/trust/privacy.pdf" },
  { name: "Dodo Payments", role: "Merchant of record: checkout, billing, tax, license keys", link: "https://dodopayments.com/privacy-policy" },
];

export default function PrivacyPage() {
  return (
    <article className="doc">
      <p className="doc-eyebrow">Legal</p>
      <h1>Privacy Policy</h1>
      <p className="doc-meta">Last updated {LEGAL_UPDATED}</p>

      <div className="doc-summary">
        <ul>
          <li>No account, no analytics, no advertising, and no tracking cookies.</li>
          <li>Your documents are stored in your own browser. The server sees a document only while compiling it.</li>
          <li>Payments are handled entirely by Dodo Payments. We never see your card details.</li>
          <li>We do not sell or share personal data for advertising.</li>
        </ul>
      </div>

      <p>
        This policy explains how {siteConfig.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;), operated by {siteConfig.author.name}, handles
        information when you use the website at <a href={siteConfig.url}>{siteConfig.url.replace(/^https:\/\//, "")}</a> and its Pro
        subscription. Contact us at <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a> with any question.
      </p>

      <h2 id="data">What we collect and why</h2>
      <div className="doc-table-wrap">
        <table className="doc-table">
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Where it lives</th>
              <th scope="col">Purpose</th>
              <th scope="col">How long</th>
            </tr>
          </thead>
          <tbody>
            {dataRows.map((row) => (
              <tr key={row.what}>
                <td>{row.what}</td>
                <td>{row.where}</td>
                <td>{row.why}</td>
                <td>{row.kept}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>What we do not collect</h2>
      <ul>
        <li>No analytics, heatmaps, session recordings, or third-party trackers.</li>
        <li>No advertising identifiers, and no data sold or shared for cross-site advertising.</li>
        <li>No card numbers or bank details. Those go straight to Dodo Payments.</li>
        <li>No copies of your documents beyond the compile itself, as described above.</li>
      </ul>

      <h2>Cookies and browser storage</h2>
      <p>
        We set two cookies, both first-party, HttpOnly (page scripts cannot read them), and sent only to our <code>/api</code>{" "}
        endpoints: <code>lv_id</code>, a random id for the free daily allowance, and <code>lv_license</code>, your license key, only
        after you activate Pro. Both are strictly necessary for the service you ask for, so there is no consent banner. The editor
        also uses your browser&rsquo;s local storage and Cache Storage for your document, settings, and recent PDFs; that data never
        leaves your device unless you compile.
      </p>

      <h2>Legal bases</h2>
      <p>If you are in the EEA, the UK, or a similar jurisdiction, we rely on:</p>
      <ul>
        <li>
          <strong>Contract</strong>: compiling your documents and providing the Pro subscription you bought.
        </li>
        <li>
          <strong>Legitimate interests</strong>: rate limiting, daily allowances, and abuse prevention that keep the free service
          running.
        </li>
        <li>
          <strong>Legal obligation</strong>: keeping transaction records for tax and accounting.
        </li>
      </ul>

      <h2>Who processes data for us</h2>
      <ul>
        {processors.map((processor) => (
          <li key={processor.name}>
            <strong>{processor.name}</strong>: {processor.role}.{" "}
            <a href={processor.link} target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </li>
        ))}
      </ul>
      <p>
        These providers may process data outside your country, including in the United States, under their own safeguards such as
        standard contractual clauses. We share data with authorities only when the law requires it.
      </p>

      <h2>Security</h2>
      <p>
        All traffic uses HTTPS. Compiles run in an isolated temporary folder with file access outside it blocked and shell commands
        disabled. Counters store only one-way hashes, never raw IP addresses, browser ids, or license keys. No system is perfectly
        secure, so please do not compile documents containing secrets you cannot afford to expose.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live (for example under the GDPR, UK GDPR, CCPA/CPRA, or India&rsquo;s DPDP Act), you can ask to access,
        correct, delete, or export your personal data, object to or restrict processing, and withdraw consent. Most of what we hold
        is anonymous or deleted within days, and your documents can be removed by clearing this site&rsquo;s data in your browser.
        For billing data, email us and we will work with Dodo Payments on your request. We reply within 30 days. You may also
        complain to your local data protection authority.
      </p>

      <h2>Self-hosted instances</h2>
      <p>
        This policy covers only the hosted service at {siteConfig.url.replace(/^https:\/\//, "")}. If you run{" "}
        <Link href="/self-host">your own copy</Link>, it sends nothing to us; the only outside requests it makes are Tectonic
        fetching TeX packages from its public package mirror. Whoever operates a self-hosted instance is responsible for its data.
      </p>

      <h2>Children</h2>
      <p>
        The service is not directed at children under 13, and the Pro subscription is for people old enough to make a purchase
        where they live. We do not knowingly collect personal data from children.
      </p>

      <h2>Changes</h2>
      <p>
        We will update this page when our practices change and revise the date above. For material changes affecting Pro
        subscribers, we will email the address on the subscription before they take effect.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or requests: <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>. See also our{" "}
        <Link href="/terms">Terms of Service</Link> and <Link href="/refund">Refund Policy</Link>.
      </p>
    </article>
  );
}
