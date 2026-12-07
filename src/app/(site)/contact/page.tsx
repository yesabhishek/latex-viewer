import type { Metadata } from "next";
import Link from "next/link";

import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Contact and Support | ${siteConfig.name}`,
  description: `How to reach ${siteConfig.name} for support, billing, and privacy requests.`,
  alternates: { canonical: "/contact" },
};

const topics = [
  { subject: "LaTeX Viewer support", label: "Support", text: "Compile problems, bugs, or questions about the editor." },
  { subject: "LaTeX Viewer billing", label: "Billing", text: "Pro, license keys, invoices, cancellations, and refunds." },
  { subject: "LaTeX Viewer privacy request", label: "Privacy", text: "Access, correction, or deletion of your data." },
];

export default function ContactPage() {
  const email = siteConfig.contactEmail;
  return (
    <article className="doc">
      <p className="doc-eyebrow">Support</p>
      <h1>Contact us</h1>
      <p className="doc-meta">We reply within 2 business days, usually sooner.</p>

      <p>
        {siteConfig.name} is built and run by {siteConfig.author.name}. Email{" "}
        <a href={`mailto:${email}`}>{email}</a> for anything at all. For billing questions, include the email address you used at
        checkout.
      </p>

      <div className="doc-table-wrap">
        <table className="doc-table">
          <tbody>
            {topics.map((topic) => (
              <tr key={topic.label}>
                <td>{topic.label}</td>
                <td>{topic.text}</td>
                <td>
                  <a href={`mailto:${email}?subject=${encodeURIComponent(topic.subject)}`}>Email</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Billing through Dodo Payments</h2>
      <p>
        Payments are processed by Dodo Payments, our merchant of record. Your receipt email from Dodo Payments has your invoice,
        your license key, and a link to manage or cancel the subscription. You can also find answers on the{" "}
        <Link href="/pricing">pricing page</Link> and in the <Link href="/refund">refund policy</Link>.
      </p>

      <h2>Bugs and feature ideas</h2>
      <p>
        The project is open source. You can also open an issue on{" "}
        <a href={`${siteConfig.repo}/issues`} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        ; please leave out personal details and private documents.
      </p>
    </article>
  );
}
