import { T } from "@/components/lang-provider";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { AdminHeader, when } from "../admin-ui";

export default async function AdminAudit() {
  await requireAdmin("/admin/audit");
  const entries = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <>
      <AdminHeader title={<T pt="Auditoria" en="Audit log" />} current="/admin/audit" isAdmin />
      <p className="shop-lead"><T pt="As últimas 200 operações feitas no painel e eventos de pagamento fora do normal." en="The last 200 operations made in the panel, plus unusual payment events." /></p>
      <table className="shop-table">
        <thead>
          <tr>
            <th><T pt="Quando" en="When" /></th>
            <th><T pt="Quem" en="Who" /></th>
            <th><T pt="Ação" en="Action" /></th>
            <th><T pt="Detalhes" en="Details" /></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{when(e.createdAt)}</td>
              <td>{e.actorName ?? <T pt="Sistema" en="System" />}</td>
              <td>{e.action}</td>
              <td className="shop-muted" style={{ wordBreak: "break-word" }}>
                {e.details}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
