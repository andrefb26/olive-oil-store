import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/server/request", () => ({ clientIp: async () => "203.0.113.7" }));
const { verifyTurnstile } = await import("@/lib/server/turnstile");

const form = (token?: string) => {
  const f = new FormData();
  if (token !== undefined) f.set("cf-turnstile-response", token);
  return f;
};
const answer = (body: object, ok = true) =>
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status: ok ? 200 : 500 }));

describe("verifyTurnstile", () => {
  beforeEach(() => {
    process.env.TURNSTILE_SECRET = "secret";
    process.env.TURNSTILE_HOSTNAMES = "lagar.example, www.lagar.example";
  });
  afterEach(() => {
    vi.restoreAllMocks();
    process.env.TURNSTILE_SECRET = "";
  });

  it("accepts a valid token for the same action and hostname, sending secret and IP", async () => {
    const fetch = answer({ success: true, action: "login", hostname: "www.lagar.example" });
    expect(await verifyTurnstile(form("tok"), "login")).toBe(true);
    const body = fetch.mock.calls[0][1]!.body as URLSearchParams;
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("tok");
    expect(body.get("remoteip")).toBe("203.0.113.7");
  });

  it("refuses a failed check, another action or another hostname", async () => {
    answer({ success: false, action: "login", hostname: "lagar.example" });
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
    answer({ success: true, action: "signup", hostname: "lagar.example" });
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
    answer({ success: true, action: "login", hostname: "evil.example" });
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
  });

  it("refuses without a token, with no hostnames, or when Cloudflare fails", async () => {
    expect(await verifyTurnstile(form(), "login")).toBe(false);
    expect(await verifyTurnstile(form("x".repeat(2049)), "login")).toBe(false);
    answer({}, false);
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("down"));
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
    process.env.TURNSTILE_HOSTNAMES = "";
    expect(await verifyTurnstile(form("tok"), "login")).toBe(false);
  });

  it("is skipped when not configured outside production", async () => {
    process.env.TURNSTILE_SECRET = "";
    expect(await verifyTurnstile(form(), "contact")).toBe(true);
  });
});
