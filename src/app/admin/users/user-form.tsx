import { ConfirmButton } from "@/app/admin/confirm-button";
import type { User } from "@prisma/client";
import { ROLE } from "@/lib/shop/labels";

export function UserForm({ user, action }: { user?: User; action: (form: FormData) => Promise<void> }) {
  return (
    <form action={action} className="shop-form" style={{ maxWidth: "36rem" }}>
      {user && <input type="hidden" name="id" value={user.id} />}
      <div className="shop-field">
        <label htmlFor="name">Nome</label>
        <input id="name" name="name" defaultValue={user?.name} required />
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" defaultValue={user?.email} required />
        </div>
        <div className="shop-field">
          <label htmlFor="phone">Telefone</label>
          <input id="phone" name="phone" type="tel" defaultValue={user?.phone ?? ""} />
        </div>
      </div>
      <div className="shop-row">
        <div className="shop-field">
          <label htmlFor="role">Papel</label>
          <select id="role" name="role" defaultValue={user?.role ?? "CUSTOMER"}>
            {Object.entries(ROLE)
              .filter(([value]) => value !== "ADMIN" || user?.role === "ADMIN")
              .map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {user && (
          <div className="shop-field">
            <label htmlFor="active">Conta</label>
            {/* A select, not a checkbox: an unticked box is not sent and would look like "no change". */}
            <select id="active" name="active" defaultValue={user.active ? "1" : "0"}>
              <option value="1">Ativa</option>
              <option value="0">Desativada</option>
            </select>
          </div>
        )}
      </div>
      <div className="shop-field">
        <label htmlFor="password">{user ? "Nova password (vazio = manter)" : "Password"}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required={!user} minLength={10} />
      </div>
      <p className="shop-hint">Mudar o papel, a password ou desativar termina as sessões abertas dessa conta.</p>
      <div>
        <ConfirmButton message="Guardar este utilizador? Mudar o papel, a password ou desativar termina as sessões abertas dessa conta.">
          Guardar
        </ConfirmButton>
      </div>
    </form>
  );
}
