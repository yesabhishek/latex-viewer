import type { BillingPeriod } from "@/lib/plans";
import { siteConfig } from "@/lib/site";

// Dodo Payments is the merchant of record: it hosts checkout, takes the payment, handles tax and
// invoices, and issues each subscriber a license key. The app never sees card details.
//
// Configure in the Vercel project (Settings > Environment Variables):
//   DODO_PAYMENTS_ENVIRONMENT   "live_mode" (default) or "test_mode"
//   DODO_PRODUCT_ID_MONTHLY     the $5 / month subscription product, e.g. pdt_...
//   DODO_PRODUCT_ID_YEARLY      the $39 / year subscription product
// Turn on license keys for both products in the Dodo dashboard, with no expiry, so a key stays
// valid exactly as long as its subscription.
//
// The pricing page is prerendered, so redeploy after changing these.

export const dodoEnvironment = process.env.DODO_PAYMENTS_ENVIRONMENT === "test_mode" ? "test_mode" : "live_mode";

const CHECKOUT_HOST = dodoEnvironment === "test_mode" ? "https://test.checkout.dodopayments.com" : "https://checkout.dodopayments.com";
export const DODO_API_BASE = dodoEnvironment === "test_mode" ? "https://test.dodopayments.com" : "https://live.dodopayments.com";

const PRODUCT_IDS: Record<BillingPeriod, string | undefined> = {
  monthly: process.env.DODO_PRODUCT_ID_MONTHLY?.trim() || undefined,
  yearly: process.env.DODO_PRODUCT_ID_YEARLY?.trim() || undefined,
};

// Where Dodo sends the buyer after paying. Dodo appends payment_id, status, email, and the
// license_key, which the activate page uses to turn Pro on in that browser.
export const ACTIVATE_PATH = "/activate";

// A static Dodo payment link for the plan, or null when the product is not configured yet.
export function checkoutUrl(period: BillingPeriod): string | null {
  const productId = PRODUCT_IDS[period];
  if (!productId || !/^[A-Za-z0-9_-]+$/.test(productId)) {
    return null;
  }
  const params = new URLSearchParams({ quantity: "1", redirect_url: `${siteConfig.url}${ACTIVATE_PATH}` });
  return `${CHECKOUT_HOST}/buy/${productId}?${params}`;
}
