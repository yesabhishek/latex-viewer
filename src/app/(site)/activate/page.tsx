import type { Metadata } from "next";

import { LicenseActivation } from "@/components/license-activation";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: `Activate Pro | ${siteConfig.name}`,
  description: `Turn on ${siteConfig.name} Pro in this browser with your license key.`,
  alternates: { canonical: "/activate" },
  // Checkout returns here with the license key in the address; keep it out of search results.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ActivatePage() {
  return <LicenseActivation contactEmail={siteConfig.contactEmail} />;
}
