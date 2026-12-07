// Which kind of deployment this build is.
//
// The hosted cloud (the default) has daily compile allowances, the Pro subscription, and the
// pricing and legal pages. A self-hosted build (SELF_HOSTED=true when running `next build`, as the
// Dockerfile and `npm run selfhost` do) has none of that: no limits beyond the machine, no license
// checks, no billing pages, and it asks search engines not to index it.
//
// next.config.ts inlines the flag at build time, so server and browser code always agree.
export const isSelfHosted = process.env.NEXT_PUBLIC_SELF_HOSTED === "true";
