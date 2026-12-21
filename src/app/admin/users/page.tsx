import { ConfirmButton } from "@/app/admin/confirm-button";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { ROLE } from "@/lib/shop/labels";
import { deleteUser, setUserRole } from "../actions";
import { AdminHeader, Flash, type SearchParams } from "../admin-ui";

export default async function AdminUsers({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdmin("/admin/users");
  const query = await searchParams;
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    include: { _count: { select: { orders: true } } },
  });

  return (
    <>
      <AdminHeader title="Utilizadores" current="/admin/users" isAdmin />
      <Flash query={query} />
      <p style={{ marginBottom: "1.5rem" }}>
        <Link className="shop-button is-outline" href="/admin/users/new">
          Novo utilizador
        </Link>
      </p>
      <table className="shop-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Email</th>
            <th>Papel</th>
            <th className="is-num">Encomendas</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>
                <Link href={`/admin/users/${u.id}`}>{u.name}</Link>
                {!u.active && <span className="shop-muted"> (desativada)</span>}
              </td>
              <td>{u.email}</td>
              <td>
                {/* The real protection is in the action; the form is a shortcut. */}
                <form action={setUserRole} className="admin-inline">
                  <input type="hidden" name="id" value={u.id} />
                  <div className="shop-field" style={{ minWidth: "8rem" }}>
                    <select name="role" defaultValue={u.role} aria-label={`Papel de ${u.name}`} disabled={u.id === actor.id}>
                      {Object.entries(ROLE)
                        .filter(([value]) => value !== "ADMIN" || u.role === "ADMIN")
                        .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {u.id !== actor.id && (
                    <ConfirmButton className="shop-link-button" message={`Mudar o papel de ${u.name}? As sessões abertas dessa conta são terminadas.`}>
                      Mudar
                    </ConfirmButton>
                  )}
                </form>
              </td>
              <td className="is-num">{u._count.orders}</td>
              <td>
                {u.id !== actor.id && (
                  <form action={deleteUser}>
                    <input type="hidden" name="id" value={u.id} />
                    <ConfirmButton
                      className="shop-link-button"
                      message={u._count.orders > 0 ? `Desativar a conta de ${u.name}? Deixa de conseguir entrar; as encomendas ficam.` : `Apagar a conta de ${u.name}? Não pode ser desfeito.`}
                      confirmLabel={u._count.orders > 0 ? "Desativar" : "Apagar"}
                    >
                      {u._count.orders > 0 ? "Desativar" : "Apagar"}
                    </ConfirmButton>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
