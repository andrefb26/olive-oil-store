// Portuguese data validation shared by checkout, profile and invoicing.
// Normalise first, validate second, and always return the canonical value:
// "912 345 678" in one row and "+351912345678" in another is how an SMS
// gateway ends up rejecting half the messages.

/** E.164 (+351912345678), or null when not recognisable as a phone number. */
export function normalizePhone(value: string | null | undefined): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;

  let digits = raw.replace(/[\s.\-()/]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;

  const international = digits.startsWith("+");
  digits = digits.replace(/\D/g, "");
  if (!digits) return null;

  if (international) {
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }

  // Without "+" only a 9-digit Portuguese number is accepted. Anything else is
  // ambiguous, and an SMS to the wrong country is worse than a refusal.
  if (/^351\d{9}$/.test(digits)) return `+${digits}`;
  if (/^[29]\d{8}$/.test(digits)) return `+351${digits}`;
  return null;
}

/** Only Portuguese mobiles receive MB WAY. */
export function isPortugueseMobile(e164: string | null | undefined): boolean {
  return /^\+3519[1236]\d{7}$/.test(String(e164 ?? ""));
}

/** "+351912345678" -> "912 345 678" (or the E.164 itself when foreign). */
export function formatPhone(e164: string | null | undefined): string {
  const value = String(e164 ?? "");
  const national = value.match(/^\+351(\d{3})(\d{3})(\d{3})$/);
  return national ? `${national[1]} ${national[2]} ${national[3]}` : value;
}

const NIF_PREFIXES = ["1", "2", "3", "45", "5", "6", "70", "71", "72", "74", "75", "77", "78", "79", "8", "90", "91", "98", "99"];

/**
 * Validates a Portuguese NIF by its check digit (mod 11). An invalid NIF is
 * otherwise only discovered when the invoicing software rejects it, i.e.
 * after the customer has paid.
 */
export function isValidNif(value: string | null | undefined): boolean {
  const nif = String(value ?? "").replace(/\D/g, "");
  if (!/^\d{9}$/.test(nif)) return false;
  if (!NIF_PREFIXES.some((prefix) => nif.startsWith(prefix))) return false;

  const sum = nif
    .slice(0, 8)
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (9 - index), 0);
  const remainder = sum % 11;
  const check = remainder < 2 ? 0 : 11 - remainder;
  return check === Number(nif[8]);
}

export function normalizeNif(value: string | null | undefined): string | null {
  const nif = String(value ?? "").replace(/\D/g, "");
  return nif || null;
}

/** "4000123" -> "4000-123", or null when it is not a Portuguese postal code. */
export function normalizePostalCode(value: string | null | undefined): string | null {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length !== 7) return null;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function normalizeEmail(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 200;
}

const COMMON_DOMAINS = [
  "gmail.com", "hotmail.com", "outlook.com", "outlook.pt", "live.com",
  "sapo.pt", "mail.pt", "iol.pt", "clix.pt", "yahoo.com", "icloud.com", "me.com",
];

function editDistance(a: string, b: string, limit = 2): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * Suggests a fix for a typo in the domain ("gmial.com" -> "gmail.com").
 * Only ever a suggestion: sending an order confirmation to an address the
 * customer did not type is worse than asking them to check.
 */
export function suggestEmailDomain(email: string): string | null {
  const [local, domain] = normalizeEmail(email).split("@");
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;
  const candidate = COMMON_DOMAINS.find((common) => editDistance(domain, common) <= 2);
  return candidate ? `${local}@${candidate}` : null;
}
