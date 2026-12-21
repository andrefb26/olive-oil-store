import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

const withSession = (method: string) =>
  new NextRequest("https://www.example.pt/admin", { method, headers: { cookie: "session=old-token" } });

describe("proxy session refresh", () => {
  it("extends the session cookie on a page visit", () => {
    expect(proxy(withSession("GET")).cookies.get("session")?.value).toBe("old-token");
  });

  // Login and logout are Server Actions (POST) that replace the cookie. Re-sending
  // the old value on the same response overwrote the new session, so every page
  // after signing in asked for the password again.
  it("leaves the cookie alone on a Server Action", () => {
    expect(proxy(withSession("POST")).cookies.get("session")).toBeUndefined();
  });
});
