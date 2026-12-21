import type { Metadata } from "next";
import { T } from "@/components/lang-provider";
import { requireUser } from "@/lib/server/auth";
import { formatPhone } from "@/lib/shop/validation";
import { AccountNav } from "./account-nav";
import { PasswordForm, ProfileForm } from "./forms";

export const metadata: Metadata = { title: "A minha conta · Lagar de Azeite de Cossourado", robots: { index: false } };

export default async function AccountPage() {
  const user = await requireUser("/account");

  return (
    <div className="shop-page">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        <T pt={`Olá, ${user.name.split(" ")[0]}`} en={`Hello, ${user.name.split(" ")[0]}`} />
      </h1>
      <p className="shop-lead">{user.email}</p>
      <AccountNav current="profile" isStaff={user.role !== "CUSTOMER"} />

      <div className="shop-grid">
        <section className="shop-section">
          <h2>
            <T pt="Dados pessoais" en="Personal details" />
          </h2>
          <p className="shop-muted" style={{ marginBottom: "1rem" }}>
            <T pt="Usados para preencher o checkout mais depressa." en="Used to fill in checkout faster." />
          </p>
          <ProfileForm
            values={{
              name: user.name,
              phone: user.phone ? formatPhone(user.phone) : "",
              nif: user.nif ?? "",
              address: user.address ?? "",
              postalCode: user.postalCode ?? "",
              city: user.city ?? "",
              newsletter: user.newsletter,
            }}
          />
        </section>
        <section className="shop-section">
          <h2>
            <T pt="Password" en="Password" />
          </h2>
          <PasswordForm />
        </section>
      </div>
    </div>
  );
}
