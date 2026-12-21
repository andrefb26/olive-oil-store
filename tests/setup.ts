// Tests never use the provider keys from .env: real Ifthenpay or Resend keys
// there would make the outcome depend on the machine. They are set to "" (not
// deleted) because Prisma loads .env on import and would otherwise refill them.
const PROVIDER_KEYS = [
  "IFTHENPAY_MBWAY_KEY", "IFTHENPAY_MULTIBANCO_KEY", "IFTHENPAY_CCARD_KEY", "IFTHENPAY_ANTI_PHISHING_KEY",
  "RESEND_API_KEY", "TURNSTILE_SECRET", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SENDER",
  "CRON_SECRET",
];
for (const key of PROVIDER_KEYS) process.env[key] = "";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgresql://lagar:lagar@localhost:5434/lagar_site_test";
process.env.COOKIE_SECRET = "test-cookie-secret";
process.env.APP_URL = "http://localhost:3000";
