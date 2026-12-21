import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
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
      <AdminHeader title={<T pt="Utilizadores" en="Users" />} current="/admin/users" isAdmin />
      <Flash query={query} />
      <p style={{ marginBottom: "1.5rem" }}>
        <Link className="shop-button is-outline" href="/admin/users/new">
          <T pt="Novo utilizador" en="New user" />
        </Link>
      </p>
      <table className="shop-table">
        <thead>
          <tr>
            <th><T pt="Nome" en="Name" /></th>
            <th>Email</th>
            <th><T pt="Papel" en="Role" /></th>
            <th className="is-num"><T pt="Encomendas" en="Orders" /></th>
            <th />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>
                <Link href={`/admin/users/${u.id}`}>{u.name}</Link>
                {!u.active && <span className="shop-muted"> <T pt="(desativada)" en="(deactivated)" /></span>}
              </td>
              <td>{u.email}</td>
              <td>
                {/* The real protection is in the action; the form is a shortcut. */}
                <form action={setUserRole} className="admin-inline">
                  <input type="hidden" name="id" value={u.id} />
                  <div className="shop-field" style={{ minWidth: "8rem" }}>
                    <label htmlFor={`role-${u.id}`} className="sr-only">
                      <T pt={`Papel de ${u.name}`} en={`Role of ${u.name}`} />
                    </label>
                    <select id={`role-${u.id}`} name="role" defaultValue={u.role} disabled={u.id === actor.id}>
                      {Object.entries(ROLE)
                        .filter(([value]) => value !== "ADMIN" || u.role === "ADMIN")
                        .map(([value, label]) => (
                        <option key={value} value={value}>
                          <Msg text={label} />
                        </option>
                      ))}
                    </select>
                  </div>
                  {u.id !== actor.id && (
                    <ConfirmButton className="shop-link-button" message={<T pt={`Mudar o papel de ${u.name}? As sessões abertas dessa conta são terminadas.`} en={`Change the role of ${u.name}? That account’s open sessions are ended.`} />}>
                      <T pt="Mudar" en="Change" />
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
                      message={
                        u._count.orders > 0 ? (
                          <T pt={`Desativar a conta de ${u.name}? Deixa de conseguir entrar; as encomendas ficam.`} en={`Deactivate the account of ${u.name}? They can no longer sign in; the orders are kept.`} />
                        ) : (
                          <T pt={`Apagar a conta de ${u.name}? Não pode ser desfeito.`} en={`Delete the account of ${u.name}? This cannot be undone.`} />
                        )
                      }
                      confirmLabel={u._count.orders > 0 ? <T pt="Desativar" en="Deactivate" /> : <T pt="Apagar" en="Delete" />}
                    >
                      {u._count.orders > 0 ? <T pt="Desativar" en="Deactivate" /> : <T pt="Apagar" en="Delete" />}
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
