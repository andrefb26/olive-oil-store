import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { emailConfigured } from "@/lib/server/email";
import { smsConfigured } from "@/lib/server/notifications/sms";
import { configuredMethods } from "@/lib/server/payments";
import { prisma } from "@/lib/server/prisma";
import { ORDER_STATUS, type Bilingual } from "@/lib/shop/labels";
import { AdminHeader, euros } from "./admin-ui";

type Check = { state: "ok" | "missing" | "warn"; text: Bilingual };

/** What is ready to sell and what is missing. Never shows a secret, only whether it is set. */
function configurationChecks(): Check[] {
  const methods = configuredMethods();
  const checks: Check[] = [];
  const add = (ok: boolean, pt: string, en: string, severity: "missing" | "warn" = "missing") =>
    checks.push({ state: ok ? "ok" : severity, text: { pt, en } });

  add(methods.includes("MBWAY"), "MB WAY: IFTHENPAY_MBWAY_KEY", "MB WAY: IFTHENPAY_MBWAY_KEY", "warn");
  add(methods.includes("MULTIBANCO"), "Multibanco: IFTHENPAY_MULTIBANCO_KEY", "Multibanco: IFTHENPAY_MULTIBANCO_KEY", "warn");
  add(methods.includes("CARD"), "Cartão (Visa/Mastercard): IFTHENPAY_CCARD_KEY", "Card (Visa/Mastercard): IFTHENPAY_CCARD_KEY", "warn");
  if (methods.length > 0) {
    add(Boolean(config.ifthenpay.antiPhishingKey), "Ifthenpay: IFTHENPAY_ANTI_PHISHING_KEY (sem isto o callback recusa tudo)", "Ifthenpay: IFTHENPAY_ANTI_PHISHING_KEY (without it the callback rejects everything)");
  }
  if (methods.length === 0) checks.push({ state: "warn", text: { pt: "Nenhum pagamento em linha ativo: as encomendas ficam registadas e o pagamento combina-se à parte.", en: "No online payment active: orders are recorded and payment is arranged separately." } });
  add(emailConfigured(), "Email: RESEND_API_KEY (obrigatório em produção)", "Email: RESEND_API_KEY (required in production)", config.isProduction ? "missing" : "warn");
  add(Boolean(process.env.TURNSTILE_SECRET), "Anti-robôs: TURNSTILE_SECRET (sem ele, login e registo falham em produção)", "Anti-bot: TURNSTILE_SECRET (without it, sign-in and registration fail in production)", config.isProduction ? "missing" : "warn");
  add(smsConfigured(), "SMS/WhatsApp: Twilio (opcional)", "SMS/WhatsApp: Twilio (optional)", "warn");
  add(Boolean(config.cronSecret), "CRON_SECRET para a limpeza diária (/api/cron/cleanup)", "CRON_SECRET for the daily cleanup (/api/cron/cleanup)", "warn");
  return checks;
}

export default async function AdminHome() {
  const user = await requireStaff("/admin");
  // Staff have no dashboard: straight to the orders.
  if (user.role !== "ADMIN") redirect("/admin/orders");

  const [orders, customers, byStatus, revenue, toShip] = await Promise.all([
    prisma.order.count(),
    prisma.user.count({ where: { role: "CUSTOMER", active: true } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.order.aggregate({ _sum: { totalCents: true }, where: { status: { in: ["PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"] } } }),
    prisma.order.count({ where: { status: { in: ["PAID", "PREPARING"] } } }),
  ]);

  return (
    <>
      <AdminHeader title={<T pt="Início" en="Home" />} current="/admin" isAdmin />
      <div className="admin-stats">
        <div className="admin-stat">
          <strong>{toShip}</strong>
          <Link href="/admin/orders?status=PAID"><T pt="Por preparar" en="To prepare" /></Link>
        </div>
        <div className="admin-stat">
          <strong>{orders}</strong> <T pt="Encomendas" en="Orders" />
        </div>
        <div className="admin-stat">
          <strong>{euros(revenue._sum.totalCents ?? 0)}</strong> <T pt="Vendas pagas" en="Paid sales" />
        </div>
        <div className="admin-stat">
          <strong>{customers}</strong> <T pt="Clientes com conta" en="Customers with an account" />
        </div>
      </div>

      <div className="shop-grid">
        <section className="shop-section">
          <h2><T pt="Encomendas por estado" en="Orders by status" /></h2>
          <table className="shop-table">
            <tbody>
              {byStatus.map((row) => (
                <tr key={row.status}>
                  <td>
                    <Link href={`/admin/orders?status=${row.status}`}><Msg text={ORDER_STATUS[row.status]} /></Link>
                  </td>
                  <td className="is-num">{row._count._all}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="shop-section">
          <h2><T pt="Configuração" en="Configuration" /></h2>
          <ul className="admin-check">
            {configurationChecks().map((c) => (
              <li key={c.text.pt} className={`is-${c.state}`}>
                <Msg text={c.text} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
