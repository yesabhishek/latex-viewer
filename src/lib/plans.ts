// Plans and prices, shared by the pricing page, the legal pages, and the compile quota.
//
// The numbers are sized for one Vercel Hobby project. Hobby includes about 4 hours of active
// CPU a month, and a compile costs roughly 2 to 5 seconds of it, so the whole app has room for
// about 3,000 compiles a month. The free tier therefore has two ceilings: a per-person daily
// allowance, and a shared daily pool (LIMITS.freePool) that stops free use well before the
// monthly CPU runs out. Pro compiles do not draw from that pool, so subscribers keep working on
// a busy day. Raise every number through environment variables after moving to Vercel Pro.

export type PlanId = "free" | "pro";

export const PRICES = {
  monthly: { amount: 5, label: "$5", period: "month", note: "Billed monthly. Cancel anytime." },
  yearly: { amount: 39, label: "$39", period: "year", note: "Billed yearly. Works out to $3.25 a month." },
} as const;

export type BillingPeriod = keyof typeof PRICES;

export const LIMITS = {
  // Compiles a day for each browser on the free plan.
  free: positiveInt(process.env.DAILY_COMPILE_LIMIT, 10),
  // Compiles a day for each IP address on the free plan, so clearing cookies does not reset it
  // while a shared office or campus network still fits a few people.
  freePerIp: positiveInt(process.env.DAILY_COMPILE_LIMIT_PER_IP, 30),
  // Free compiles a day across everyone: about 1,800 a month, leaving CPU headroom for Pro.
  freePool: positiveInt(process.env.DAILY_COMPILE_LIMIT_FREE_POOL, 60),
  // Compiles a day for each Pro license key, across every browser that uses it.
  pro: positiveInt(process.env.DAILY_COMPILE_LIMIT_PRO, 100),
} as const;

export const PLANS = {
  free: {
    name: "Free",
    tagline: "For trying things out and the occasional document.",
    features: [
      `${LIMITS.free} compiles a day`,
      "Full editor with autocomplete and error jumps",
      "PDF, text, and Markdown previews",
      "Unlimited cached and repeated builds",
      "Your source stays in your browser",
    ],
  },
  pro: {
    name: "Pro",
    tagline: "For people who write LaTeX every day.",
    features: [
      `${LIMITS.pro} compiles a day`,
      "Not affected by the shared free-tier cap on busy days",
      "Auto compile as you type without running out",
      "Everything in Free",
      "Email support",
    ],
  },
  selfHost: {
    name: "Self-host",
    tagline: "Run it on your own machine or server.",
    features: [
      "No daily limits beyond your hardware",
      "Documents never leave your network",
      "One command with Docker or Node.js",
      "You install updates and keep it secure",
      "Community support on GitHub",
    ],
  },
} as const;

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
