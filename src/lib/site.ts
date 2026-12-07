export const siteConfig = {
  name: "LaTeX Viewer",
  title: "LaTeX Viewer: Online LaTeX Editor and PDF Previewer",
  description:
    "A free online LaTeX editor with instant PDF preview. Write or import .tex files, compile with Tectonic, jump to errors, and copy clean text or Markdown.",
  url: "https://latex-viewer-alpha.vercel.app",
  repo: "https://github.com/yesabhishek/latex-viewer",
  author: { name: "Abhishek Choudhury", url: "https://github.com/yesabhishek" },
  // Support and privacy contact, shown on the contact and legal pages.
  contactEmail: "choudhuryabhishek76@gmail.com",
  keywords: [
    "LaTeX viewer",
    "online LaTeX editor",
    "LaTeX previewer",
    "LaTeX to PDF",
    "Tectonic LaTeX",
    "TeX editor",
    "Overleaf alternative",
    "PDF compiler",
  ],
} as const;

// Pages linked from every page footer and the editor's status bar. Payment providers check that
// pricing, terms, privacy, refunds, and a contact route are all reachable without signing in.
export const SITE_LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/self-host", label: "Self-host" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refund", label: "Refunds" },
  { href: "/contact", label: "Contact" },
] as const;

// Shown on the legal pages. Update when the policies change.
export const LEGAL_UPDATED = "December 7, 2026";

// The self-hosted Docker image, published by .github/workflows/docker.yml when a v* tag is pushed.
// Leave `published` false until the first image exists, so the guide never shows a pull that fails.
export const dockerImage = { name: "ghcr.io/yesabhishek/latex-viewer", published: false } as const;
