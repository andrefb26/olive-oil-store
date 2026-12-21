import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { AdminHeader, when } from "../admin-ui";

export default async function AdminAudit() {
  await requireAdmin("/admin/audit");
  const entries = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });

  return (
    <>
      <AdminHeader title="Auditoria" current="/admin/audit" isAdmin />
      <p className="shop-lead">As últimas 200 operações feitas no painel e eventos de pagamento fora do normal.</p>
      <table className="shop-table">
        <thead>
          <tr>
            <th>Quando</th>
            <th>Quem</th>
            <th>Ação</th>
            <th>Detalhes</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{when(e.createdAt)}</td>
              <td>{e.actorName ?? "Sistema"}</td>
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
