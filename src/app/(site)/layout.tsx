import Link from "next/link";
import { notFound } from "next/navigation";

import { Wordmark } from "@/components/logo";
import { isSelfHosted } from "@/lib/deployment";
import { SITE_LINKS, siteConfig } from "@/lib/site";

// Shared frame for the pricing, legal, contact, and activation pages. The editor at / has its
// own full-screen layout and links here from its status bar.

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Pricing, billing, and our legal pages describe the hosted cloud, not someone's own instance.
  if (isSelfHosted) {
    notFound();
  }
  return (
    <div className="site">
      <header className="site-header">
        <Link href="/" aria-label={`${siteConfig.name} editor`}>
          <Wordmark />
        </Link>
        <nav className="site-nav" aria-label="Site">
          <Link href="/pricing">Pricing</Link>
          <Link href="/self-host">Self-host</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/contact">Contact</Link>
          <Link className="button primary" href="/">
            Open editor
          </Link>
        </nav>
      </header>

      <main className="site-main">{children}</main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <nav aria-label="Legal and support">
            {SITE_LINKS.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
            <a href={siteConfig.repo} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </nav>
          <p>
            © {new Date().getFullYear()} {siteConfig.author.name}. Payments are processed by Dodo Payments, our merchant of
            record.
          </p>
        </div>
      </footer>
    </div>
  );
}
