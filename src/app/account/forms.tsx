"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { T, useLang } from "@/components/lang-provider";
import { Field } from "@/components/shop/field";
import { Msg } from "@/components/shop/money";
import { Turnstile } from "@/components/turnstile";
import {
  changePasswordAction,
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
  updateProfileAction,
  type FormState,
} from "./actions";

type Action = (previous: FormState, form: FormData) => Promise<FormState>;

function AccountForm({
  action,
  submit,
  turnstile,
  children,
}: {
  action: Action;
  submit: { pt: string; en: string };
  /** Public forms get Cloudflare's "are you human?" check for this action. */
  turnstile?: "login" | "signup" | "forgot";
  children: (state: FormState) => ReactNode;
}) {
  const { t, lang } = useLang();
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={formAction} className="shop-form" noValidate>
      <input type="hidden" name="locale" value={lang} />
      {state.errors?.general && (
        <p className="shop-alert is-error" role="alert">
          <Msg text={state.errors.general} />
        </p>
      )}
      {state.message && (
        <p className="shop-alert is-success" role="status">
          <Msg text={state.message} />
        </p>
      )}
      {children(state)}
      {turnstile && <Turnstile action={turnstile} resetKey={state} />}
      <div>
        <button type="submit" className="shop-button" disabled={pending}>
          {pending ? "…" : t(submit.pt, submit.en)}
        </button>
      </div>
    </form>
  );
}

export function LoginForm({ next }: { next: string }) {
  const { t } = useLang();
  return (
    <AccountForm action={loginAction} submit={{ pt: "Entrar", en: "Sign in" }} turnstile="login">
      {(state) => (
        <>
          <input type="hidden" name="next" value={next} />
          <Field name="email" type="email" label={t("Email", "Email")} autoComplete="email" defaultValue={state.values?.email} />
          <Field name="password" type="password" label={t("Password", "Password")} autoComplete="current-password" />
          <p className="shop-muted">
            <Link href="/account/forgot" className="underline underline-offset-4">
              <T pt="Esqueceu-se da password?" en="Forgot your password?" />
            </Link>
          </p>
        </>
      )}
    </AccountForm>
  );
}

export function RegisterForm({ email, order, token }: { email: string; order: string; token: string }) {
  const { t } = useLang();
  return (
    <AccountForm action={registerAction} submit={{ pt: "Criar conta", en: "Create account" }} turnstile="signup">
      {(state) => {
        const v = state.values ?? {};
        return (
          <>
            <input type="hidden" name="order" value={order} />
            <input type="hidden" name="t" value={token} />
            <Field name="name" label={t("Nome", "Name")} autoComplete="name" defaultValue={v.name} error={state.errors?.name} />
            <Field name="email" type="email" label={t("Email", "Email")} autoComplete="email" defaultValue={v.email ?? email} error={state.errors?.email} />
            <Field
              name="password"
              type="password"
              label={t("Password", "Password")}
              autoComplete="new-password"
              error={state.errors?.password}
              hint={t("Pelo menos 10 caracteres.", "At least 10 characters.")}
            />
            <div className="shop-row">
              <Field name="phone" type="tel" label={t("Telemóvel (opcional)", "Mobile (optional)")} autoComplete="tel" defaultValue={v.phone} error={state.errors?.phone} />
              <Field name="nif" label={t("NIF (opcional)", "NIF (optional)")} defaultValue={v.nif} error={state.errors?.nif} />
            </div>
            <label className="shop-check">
              <input type="checkbox" name="newsletter" />
              <T pt="Quero receber novidades do lagar por email." en="Send me news from the mill by email." />
            </label>
          </>
        );
      }}
    </AccountForm>
  );
}

export function ForgotForm() {
  const { t } = useLang();
  return (
    <AccountForm action={forgotPasswordAction} submit={{ pt: "Enviar link", en: "Send link" }} turnstile="forgot">
      {() => <Field name="email" type="email" label={t("Email", "Email")} autoComplete="email" />}
    </AccountForm>
  );
}

export function ResetForm({ token, activate }: { token: string; activate: boolean }) {
  const { t } = useLang();
  return (
    <AccountForm
      action={resetPasswordAction}
      submit={activate ? { pt: "Ativar conta", en: "Activate account" } : { pt: "Guardar password", en: "Save password" }}
    >
      {(state) => (
        <>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="activate" value={activate ? "1" : ""} />
          <Field
            name="password"
            type="password"
            label={t("Nova password", "New password")}
            autoComplete="new-password"
            error={state.errors?.password}
            hint={t("Pelo menos 10 caracteres.", "At least 10 characters.")}
          />
        </>
      )}
    </AccountForm>
  );
}

export function ProfileForm({ values }: { values: Record<string, string | boolean> }) {
  const { t } = useLang();
  const str = (key: string) => (typeof values[key] === "string" ? (values[key] as string) : "");
  return (
    <AccountForm action={updateProfileAction} submit={{ pt: "Guardar", en: "Save" }}>
      {(state) => (
        <>
          <Field name="name" label={t("Nome", "Name")} autoComplete="name" defaultValue={state.values?.name ?? str("name")} error={state.errors?.name} />
          <div className="shop-row">
            <Field name="phone" type="tel" label={t("Telemóvel", "Mobile")} autoComplete="tel" defaultValue={state.values?.phone ?? str("phone")} error={state.errors?.phone} />
            <Field name="nif" label={t("NIF", "NIF")} defaultValue={state.values?.nif ?? str("nif")} error={state.errors?.nif} />
          </div>
          <Field name="address" label={t("Morada", "Address")} autoComplete="street-address" defaultValue={state.values?.address ?? str("address")} />
          <div className="shop-row is-postal">
            <Field
              name="postalCode"
              label={t("Código postal", "Postal code")}
              autoComplete="postal-code"
              defaultValue={state.values?.postalCode ?? str("postalCode")}
              error={state.errors?.postalCode}
            />
            <Field name="city" label={t("Localidade", "Town / city")} defaultValue={state.values?.city ?? str("city")} />
          </div>
          <label className="shop-check">
            <input type="checkbox" name="newsletter" defaultChecked={values.newsletter === true} />
            <T pt="Quero receber novidades do lagar por email." en="Send me news from the mill by email." />
          </label>
        </>
      )}
    </AccountForm>
  );
}

export function PasswordForm() {
  const { t } = useLang();
  return (
    <AccountForm action={changePasswordAction} submit={{ pt: "Alterar password", en: "Change password" }}>
      {(state) => (
        <>
          <Field name="currentPassword" type="password" label={t("Password atual", "Current password")} autoComplete="current-password" error={state.errors?.currentPassword} />
          <Field name="newPassword" type="password" label={t("Nova password", "New password")} autoComplete="new-password" error={state.errors?.newPassword} />
        </>
      )}
    </AccountForm>
  );
}
