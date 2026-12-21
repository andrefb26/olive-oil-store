import "server-only";

// Environment configuration. Read lazily: `next build` imports these modules
// without a runtime environment, so nothing here may throw at import time.

const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

const DEV_COOKIE_SECRET = "development-secret-change-in-production";

function env(name: string): string | null {
  const value = process.env[name];
  return value && value.trim() !== "" ? value : null;
}

function required(name: string, devFallback?: string): string {
  const value = env(name);
  if (value) return value;
  if (!isProduction && devFallback !== undefined) return devFallback;
  throw new Error(`Missing environment variable ${name}. See .env.example.`);
}

export const config = {
  isProduction,
  isTest,

  get appUrl(): string {
    const url = env("APP_URL") ?? "http://localhost:3000";
    // Payment returns and emailed links would point at a redirecting address.
    // localhost is exempt so `npm run preview` (a production build) runs locally.
    if (isProduction && !url.startsWith("https://") && !/^http:\/\/localhost(:\d+)?\/?$/.test(url)) {
      throw new Error("APP_URL must use https:// in production.");
    }
    return url.replace(/\/$/, "");
  },

  get cookieSecret(): string {
    const secret = required("COOKIE_SECRET", DEV_COOKIE_SECRET);
    if (isProduction && secret === DEV_COOKIE_SECRET) {
      throw new Error("COOKIE_SECRET must be set in production.");
    }
    return secret;
  },

  // __Host- makes the browser require Secure, Path=/ and no Domain. Without
  // Secure in development, a prefixed cookie would be rejected.
  cookiePrefix: isProduction ? "__Host-" : "",
  sessionMaxAgeMs: 30 * 24 * 60 * 60 * 1000,
  cartMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  passwordResetMaxAgeMs: 60 * 60 * 1000,

  email: {
    get resendApiKey() {
      return env("RESEND_API_KEY");
    },
    get from() {
      return env("EMAIL_FROM") ?? "Lagar de Azeite de Cossourado <nao-responder@localhost>";
    },
  },

  ifthenpay: {
    get mbwayKey() {
      return env("IFTHENPAY_MBWAY_KEY");
    },
    get multibancoKey() {
      return env("IFTHENPAY_MULTIBANCO_KEY");
    },
    get cardKey() {
      return env("IFTHENPAY_CCARD_KEY");
    },
    // Authenticates every callback. Without it the callback answers 503.
    get antiPhishingKey() {
      return env("IFTHENPAY_ANTI_PHISHING_KEY");
    },
    // Days until a Multibanco reference expires. 0 = never (not recommended:
    // a reference with no end of life stays payable forever and holds stock).
    get validityDays() {
      return Number(env("IFTHENPAY_VALIDITY_DAYS") ?? 3);
    },
    get baseUrl() {
      return env("IFTHENPAY_BASE_URL") ?? "https://api.ifthenpay.com";
    },
  },

  invoicing: {
    // Olive oil: 6% mainland, 5% Madeira, 4% Azores. Catalogue prices include it.
    get vatPercent() {
      return Number(env("VAT_PERCENT") ?? 6);
    },
  },

  sms: {
    get provider() {
      return (env("SMS_PROVIDER") ?? "OFF").toUpperCase();
    },
    get channel(): "SMS" | "WHATSAPP" {
      return (env("SMS_CHANNEL") ?? "SMS").toUpperCase() === "WHATSAPP" ? "WHATSAPP" : "SMS";
    },
    twilio: {
      get accountSid() {
        return env("TWILIO_ACCOUNT_SID");
      },
      get authToken() {
        return env("TWILIO_AUTH_TOKEN");
      },
      // A bought number (+351…), an alphanumeric sender or a Messaging Service (MG…).
      get sender() {
        return env("TWILIO_SENDER");
      },
      get whatsappSender() {
        return env("TWILIO_WHATSAPP_SENDER");
      },
    },
  },

  // Bump whenever the terms change: each order stores the version accepted.
  get termsVersion() {
    return env("TERMS_VERSION") ?? "2026-12";
  },

  // Protects /api/cron/cleanup.
  get cronSecret() {
    return env("CRON_SECRET");
  },

  initialAdmin: {
    get name() {
      return env("ADMIN_NAME") ?? "Administrador";
    },
    get email() {
      return (env("ADMIN_EMAIL") ?? "geral@lagar-demo.example").toLowerCase();
    },
    get password() {
      return env("ADMIN_PASSWORD");
    },
  },
};
