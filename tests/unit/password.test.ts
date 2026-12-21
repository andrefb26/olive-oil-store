import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import { hashPassword, needsRehash, verifyPassword } from "@/lib/server/password";

describe("password", () => {
  it("hashes with PBKDF2 and verifies only the right password", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).toMatch(/^pbkdf2\$100000\$/);
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong horse battery", hash)).toBe(false);
    expect(needsRehash(hash)).toBe(false);
  });

  it("still accepts old bcrypt hashes and marks them for rehash", async () => {
    const old = await bcrypt.hash("legacy password", 4);
    expect(await verifyPassword("legacy password", old)).toBe(true);
    expect(await verifyPassword("other password", old)).toBe(false);
    expect(needsRehash(old)).toBe(true);
  });

  it("rejects empty and malformed hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "pbkdf2$100000$onlysalt")).toBe(false);
  });
});
