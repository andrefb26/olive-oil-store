import { config } from "@/lib/server/config";
import { prisma } from "@/lib/server/prisma";
import { releaseStock } from "@/lib/server/stock";
import { safeEqual } from "@/lib/server/tokens";

// Daily housekeeping: data retention (GDPR) and freeing stock held by orders
// that can no longer be paid. Call once a day with the CRON_SECRET:
//   curl -H "Authorization: Bearer $CRON_SECRET" https://DOMAIN/api/cron/cleanup
// (Vercel Cron sends that header by itself.) Retention periods must match the
// privacy policy. Orders themselves are kept 10 years for tax purposes.

const DAY = 24 * 60 * 60 * 1000;
const AUDIT_RETENTION_DAYS = 730;
const LOGIN_ATTEMPT_RETENTION_DAYS = 7;
// Newsletter consent lapses 24 months after it was given (privacy policy).
const NEWSLETTER_CONSENT_DAYS = 730;
// A registration whose email was never confirmed, and with no orders, is deleted after this.
const UNCONFIRMED_ACCOUNT_DAYS = 30;
// An unpaid order whose payment instructions all expired is given up after this grace period.
const STALE_ORDER_GRACE_HOURS = 24;

export async function GET(request: Request) {
  const secret = config.cronSecret;
  const sent = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secret || !safeEqual(sent, secret)) return Response.json({ error: "Unauthorized." }, { status: 401 });

  const now = new Date();
  const sessions = await prisma.session.deleteMany({ where: { expiresAt: { lt: now } } });
  const resetTokens = await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } });
  const auditLogs = await prisma.auditLog.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - AUDIT_RETENTION_DAYS * DAY) } },
  });
  const loginAttempts = await prisma.loginAttempt.deleteMany({
    where: { lastFailure: { lt: new Date(now.getTime() - LOGIN_ATTEMPT_RETENTION_DAYS * DAY) } },
  });

  const unconfirmedAccounts = await prisma.user.deleteMany({
    where: {
      role: "CUSTOMER",
      emailVerifiedAt: null,
      orders: { none: {} },
      createdAt: { lt: new Date(now.getTime() - UNCONFIRMED_ACCOUNT_DAYS * DAY) },
    },
  });

  const consentCutoff = new Date(now.getTime() - NEWSLETTER_CONSENT_DAYS * DAY);
  const lapsedUsers = await prisma.user.updateMany({
    where: { newsletter: true, OR: [{ newsletterSince: { lt: consentCutoff } }, { newsletterSince: null }] },
    data: { newsletter: false, newsletterSince: null },
  });
  const lapsedOrders = await prisma.order.updateMany({
    where: { newsletter: true, createdAt: { lt: consentCutoff } },
    data: { newsletter: false },
  });

  // PENDING orders whose every payment has expired (an unpaid Multibanco
  // reference, a lapsed MB WAY request) hold stock nobody will buy.
  const cutoff = new Date(now.getTime() - STALE_ORDER_GRACE_HOURS * 60 * 60 * 1000);
  const stale = await prisma.order.findMany({
    where: {
      status: "PENDING",
      payments: { some: {}, every: { status: { in: ["PENDING", "EXPIRED", "FAILED"] }, expiresAt: { lt: cutoff } } },
    },
    include: { lines: true },
  });
  let expiredOrders = 0;
  for (const order of stale) {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "FAILED" } });
      if (count === 0) return;
      await tx.payment.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "EXPIRED" } });
      await releaseStock(tx, order.lines);
      expiredOrders += 1;
    });
  }

  return Response.json({
    sessions: sessions.count,
    resetTokens: resetTokens.count,
    auditLogs: auditLogs.count,
    loginAttempts: loginAttempts.count,
    unconfirmedAccounts: unconfirmedAccounts.count,
    lapsedNewsletter: lapsedUsers.count + lapsedOrders.count,
    expiredOrders,
  });
}
