/** Cloudflare's published always-pass widget. Not a secret. Production must set the real keys in the Apps dashboard. */
export const TEST_TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
export const TEST_TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";

export interface AppConfig {
  environment: string;
  production: boolean;
  emailProvider: string;
  emailFrom: string;
  turnstileSiteKey: string;
  turnstileSecretKey: string;
  publicBaseUrl: string;
  resendApiKey?: string;
  showOutbox: boolean;
}

export function appConfig(req?: Request): AppConfig {
  const hosted = Boolean(process.env.VERCEL || process.env.CURSOR_APP_ID);
  const environment = process.env.ENVIRONMENT?.trim() || (hosted ? "preview" : "development");
  const production = environment === "production";
  const configuredBase = process.env.PUBLIC_BASE_URL?.trim().replace(/\/$/, "") ?? "";
  return {
    environment,
    production,
    emailProvider: (process.env.EMAIL_PROVIDER || "console").trim(),
    emailFrom: process.env.EMAIL_FROM?.trim() || "QuoteLocal NC <quotes@example.com>",
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY?.trim() || (production ? "" : TEST_TURNSTILE_SITE_KEY),
    turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY?.trim() || (production ? "" : TEST_TURNSTILE_SECRET_KEY),
    publicBaseUrl: configuredBase || (req ? new URL(req.url).origin : "http://127.0.0.1:8787"),
    resendApiKey: process.env.RESEND_API_KEY?.trim() || undefined,
    showOutbox: !production,
  };
}

export function cronAuthorized(req: Request, production: boolean): boolean {
  if (!production) return true;
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  // The Vercel cron runner sets this header and does not forward a visitor's copy of it.
  if (process.env.VERCEL && req.headers.get("x-vercel-cron") === "1") return true;
  return false;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "127.0.0.1";
  return req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || "127.0.0.1";
}
