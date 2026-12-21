import { beforeEach, describe, expect, it } from "vitest";
import { GET as cleanup } from "@/app/api/cron/cleanup/route";
import { placeOrder } from "@/lib/server/checkout";
import { prisma } from "@/lib/server/prisma";
import { checkRoleChange } from "@/lib/server/roles";
import { cartOf, checkoutData, makeProduct, resetDatabase } from "../helpers";

beforeEach(resetDatabase);

const user = (role: "ADMIN" | "STAFF" | "CUSTOMER", email: string) =>
  prisma.user.create({ data: { name: email, email, role, passwordHash: "x" } });

describe("role guards", () => {
  it("never lets the last active admin be demoted or deactivated", async () => {
    const admin = await user("ADMIN", "a@lagar.pt");
    const staff = await user("STAFF", "s@lagar.pt");
    // Another admin acting on the only admin (impossible today, but the rule must hold).
    expect(await checkRoleChange({ target: admin, newRole: "STAFF", newActive: true, actorId: staff.id })).toContain("última conta");
    expect(await checkRoleChange({ target: admin, newRole: "ADMIN", newActive: false, actorId: staff.id })).toContain("última conta");
  });

  it("stops admins from demoting themselves, but allows demoting another admin", async () => {
    const a = await user("ADMIN", "a@lagar.pt");
    const b = await user("ADMIN", "b@lagar.pt");
    expect(await checkRoleChange({ target: a, newRole: "CUSTOMER", newActive: true, actorId: a.id })).toContain("próprio papel");
    expect(await checkRoleChange({ target: b, newRole: "STAFF", newActive: true, actorId: a.id })).toBeNull();
  });

  it("never promotes an account to admin", async () => {
    const a = await user("ADMIN", "a@lagar.pt");
    const s = await user("STAFF", "s@lagar.pt");
    expect(await checkRoleChange({ target: s, newRole: "ADMIN", newActive: true, actorId: a.id })).toContain("promover");
  });
});

describe("daily cleanup", () => {
  it("needs the cron secret", async () => {
    process.env.CRON_SECRET = "cron-secret";
    expect((await cleanup(new Request("http://localhost/api/cron/cleanup"))).status).toBe(401);
    expect((await cleanup(new Request("http://localhost/api/cron/cleanup", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);
  });

  it("gives up unpaid orders whose references expired and returns their stock", async () => {
    process.env.CRON_SECRET = "cron-secret";
    const oil = await makeProduct({ manageStock: true, stock: 4 });
    const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 3]), user: null, locale: "pt" });
    if (!result.ok) throw new Error("order not placed");
    await prisma.payment.create({
      data: {
        orderId: result.order.id, provider: "IFTHENPAY", method: "MULTIBANCO", externalRef: "old",
        amountCents: result.order.totalCents, expiresAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.session.create({ data: { tokenHash: "h", expiresAt: new Date(0), user: { create: { name: "x", email: "x@x.pt", passwordHash: "x" } } } });

    const response = await cleanup(new Request("http://localhost/api/cron/cleanup", { headers: { authorization: "Bearer cron-secret" } }));
    expect(await response.json()).toMatchObject({ expiredOrders: 1, sessions: 1 });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: result.order.id } })).status).toBe("FAILED");
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(4);
  });

  it("withdraws newsletter consent 24 months after it was given", async () => {
    process.env.CRON_SECRET = "cron-secret";
    const old = new Date(Date.now() - 731 * 24 * 60 * 60 * 1000);
    const base = { passwordHash: "x", newsletter: true };
    const lapsed = await prisma.user.create({ data: { ...base, name: "a", email: "a@x.pt", newsletterSince: old } });
    const fresh = await prisma.user.create({ data: { ...base, name: "b", email: "b@x.pt", newsletterSince: new Date() } });

    await cleanup(new Request("http://localhost/api/cron/cleanup", { headers: { authorization: "Bearer cron-secret" } }));
    expect((await prisma.user.findUniqueOrThrow({ where: { id: lapsed.id } })).newsletter).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: fresh.id } })).newsletter).toBe(true);
  });

  it("deletes unconfirmed registrations after 30 days, but never an account with orders", async () => {
    process.env.CRON_SECRET = "cron-secret";
    const old = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const abandoned = await prisma.user.create({ data: { name: "a", email: "a@x.pt", passwordHash: "x", createdAt: old } });
    const confirmed = await prisma.user.create({ data: { name: "b", email: "b@x.pt", passwordHash: "x", createdAt: old, emailVerifiedAt: old } });
    const oil = await makeProduct();
    const result = await placeOrder({ data: checkoutData({ email: "c@x.pt", emailConfirm: "c@x.pt" }), cart: cartOf([oil, 1]), user: null, locale: "pt" });
    if (!result.ok) throw new Error("order not placed");
    await prisma.user.update({ where: { email: "c@x.pt" }, data: { createdAt: old } });

    await cleanup(new Request("http://localhost/api/cron/cleanup", { headers: { authorization: "Bearer cron-secret" } }));
    expect(await prisma.user.findUnique({ where: { id: abandoned.id } })).toBeNull();
    expect(await prisma.user.findUnique({ where: { id: confirmed.id } })).not.toBeNull();
    expect(await prisma.user.findUnique({ where: { email: "c@x.pt" } })).not.toBeNull();
  });
});
