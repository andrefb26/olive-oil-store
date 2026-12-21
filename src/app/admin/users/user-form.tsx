import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import { ConfirmButton } from "@/app/admin/confirm-button";
import type { User } from "@prisma/client";
import { ROLE } from "@/lib/shop/labels";

export function UserForm({ user, action }: { user?: User; action: (form: FormData) => Promise<void> }) {
  return (
    <form action={action} className="shop-form" style={{ maxWidth: "36rem" }}>
      {user && <input type="hidden" name="id" value={user.id} />}
      <div className="shop-field">
        <label htmlFor="name"><T pt="Nome" en="Name" /></label>
        <input id="name" name="name" defaultValue={user?.name} required />
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" defaultValue={user?.email} required />
        </div>
        <div className="shop-field">
          <label htmlFor="phone"><T pt="Telefone" en="Phone" /></label>
          <input id="phone" name="phone" type="tel" defaultValue={user?.phone ?? ""} />
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="role"><T pt="Papel" en="Role" /></label>
          <select id="role" name="role" defaultValue={user?.role ?? "CUSTOMER"}>
            {Object.entries(ROLE)
              .filter(([value]) => value !== "ADMIN" || user?.role === "ADMIN")
              .map(([value, label]) => (
              <option key={value} value={value}>
                <Msg text={label} />
              </option>
            ))}
          </select>
        </div>
        {user && (
          <div className="shop-field">
            <label htmlFor="active"><T pt="Conta" en="Account" /></label>
            {/* A select, not a checkbox: an unticked box is not sent and would look like "no change". */}
            <select id="active" name="active" defaultValue={user.active ? "1" : "0"}>
              <option value="1"><T pt="Ativa" en="Active" /></option>
              <option value="0"><T pt="Desativada" en="Deactivated" /></option>
            </select>
          </div>
        )}
      </div>
      <div className="shop-field">
        <label htmlFor="password">{user ? <T pt="Nova password (vazio = manter)" en="New password (empty = keep)" /> : "Password"}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required={!user} minLength={10} />
      </div>
      <p className="shop-hint"><T pt="Mudar o papel, a password ou desativar termina as sessões abertas dessa conta." en="Changing the role or password, or deactivating, ends that account’s open sessions." /></p>
      <div>
        <ConfirmButton message={<T pt="Guardar este utilizador? Mudar o papel, a password ou desativar termina as sessões abertas dessa conta." en="Save this user? Changing the role or password, or deactivating, ends that account’s open sessions." />}>
          <T pt="Guardar" en="Save" />
        </ConfirmButton>
      </div>
    </form>
  );
}
