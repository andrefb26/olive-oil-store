import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { emailConfigured } from "@/lib/server/email";
import { smsConfigured } from "@/lib/server/notifications/sms";
import { configuredMethods } from "@/lib/server/payments";
import { prisma } from "@/lib/server/prisma";
import { ORDER_STATUS } from "@/lib/shop/labels";
import { AdminHeader, euros } from "./admin-ui";

type Check = { state: "ok" | "missing" | "warn"; text: string };

/** What is ready to sell and what is missing. Never shows a secret, only whether it is set. */
function configurationChecks(): Check[] {
  const methods = configuredMethods();
  const checks: Check[] = [];
  const add = (ok: boolean, text: string, severity: "missing" | "warn" = "missing") =>
    checks.push({ state: ok ? "ok" : severity, text });

  add(methods.includes("MBWAY"), "MB WAY: IFTHENPAY_MBWAY_KEY", "warn");
  add(methods.includes("MULTIBANCO"), "Multibanco: IFTHENPAY_MULTIBANCO_KEY", "warn");
  add(methods.includes("CARD"), "Cartão (Visa/Mastercard): IFTHENPAY_CCARD_KEY", "warn");
  if (methods.length > 0) {
    add(Boolean(config.ifthenpay.antiPhishingKey), "Ifthenpay: IFTHENPAY_ANTI_PHISHING_KEY (sem isto o callback recusa tudo)");
  }
  if (methods.length === 0) checks.push({ state: "warn", text: "Nenhum pagamento em linha ativo: as encomendas ficam registadas e o pagamento combina-se à parte." });
  add(emailConfigured(), "Email: RESEND_API_KEY (obrigatório em produção)", config.isProduction ? "missing" : "warn");
  add(Boolean(process.env.TURNSTILE_SECRET), "Anti-robôs: TURNSTILE_SECRET (sem ele, login e registo falham em produção)", config.isProduction ? "missing" : "warn");
  add(smsConfigured(), "SMS/WhatsApp: Twilio (opcional)", "warn");
  add(Boolean(config.cronSecret), "CRON_SECRET para a limpeza diária (/api/cron/cleanup)", "warn");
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
      <AdminHeader title="Início" current="/admin" isAdmin />
      <div className="admin-stats">
        <div className="admin-stat">
          <strong>{toShip}</strong>
          <Link href="/admin/orders?status=PAID">Por preparar</Link>
        </div>
        <div className="admin-stat">
          <strong>{orders}</strong> Encomendas
        </div>
        <div className="admin-stat">
          <strong>{euros(revenue._sum.totalCents ?? 0)}</strong> Vendas pagas
        </div>
        <div className="admin-stat">
          <strong>{customers}</strong> Clientes com conta
        </div>
      </div>

      <div className="shop-grid">
        <section className="shop-section">
          <h2>Encomendas por estado</h2>
          <table className="shop-table">
            <tbody>
              {byStatus.map((row) => (
                <tr key={row.status}>
                  <td>
                    <Link href={`/admin/orders?status=${row.status}`}>{ORDER_STATUS[row.status].pt}</Link>
                  </td>
                  <td className="is-num">{row._count._all}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="shop-section">
          <h2>Configuração</h2>
          <ul className="admin-check">
            {configurationChecks().map((c) => (
              <li key={c.text} className={`is-${c.state}`}>
                {c.text}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
