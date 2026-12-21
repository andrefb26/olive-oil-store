import type { Metadata } from "next";
import { T } from "@/components/lang-provider";
import { ForgotForm } from "../forms";

export const metadata: Metadata = { title: "Recuperar password · Lagar de Azeite de Cossourado", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        <T pt="Recuperar password" en="Reset your password" />
      </h1>
      <p className="shop-lead">
        <T
          pt="Indique o email da sua conta. Enviamos um link para definir uma nova password."
          en="Enter your account email. We will send you a link to set a new password."
        />
      </p>
      <ForgotForm />
    </div>
  );
}
