"use server";

import { redirect } from "next/navigation";
import type { Bilingual } from "@/lib/shop/labels";
import { prisma } from "@/lib/server/prisma";
import { config } from "@/lib/server/config";
import { sendEmail } from "@/lib/server/email";
import { buttonEmail } from "@/lib/server/email-template";
import { orderTokenMatches } from "@/lib/server/access";
import { clearFailures, isLocked, recordFailure } from "@/lib/server/login-attempts";
import { verifyTurnstile } from "@/lib/server/turnstile";
import { hashPassword, MIN_PASSWORD_LENGTH, needsRehash, verifyPassword } from "@/lib/server/password";
import { rateLimit } from "@/lib/server/rate-limit";
import { safeNextPath } from "@/lib/server/request";
import { endSession, getCurrentUser, revokeSessions, startSession } from "@/lib/server/session";
import { sendAccountLink, validAccountToken } from "@/lib/server/account-links";
import { generateToken, hashToken } from "@/lib/server/tokens";
import { isValidEmail, isValidNif, normalizeEmail, normalizeNif, normalizePhone, normalizePostalCode } from "@/lib/shop/validation";

export type FormState = {
  errors?: Record<string, Bilingual>;
  message?: Bilingual;
  values?: Record<string, string>;
};

const TOO_MANY: FormState = {
  errors: { general: { pt: "Demasiadas tentativas. Tente novamente dentro de alguns minutos.", en: "Too many attempts. Please try again in a few minutes." } },
};
const PASSWORD_TOO_SHORT: Bilingual = {
  pt: `A password tem de ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  en: `The password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
};

const field = (form: FormData, key: string, max = 200) => String(form.get(key) ?? "").trim().slice(0, max);
const checked = (form: FormData, key: string) => ["on", "true", "1"].includes(String(form.get(key) ?? ""));
const langOf = (form: FormData) => (form.get("locale") === "en" ? "en" : "pt");

const NOT_HUMAN: FormState = {
  errors: {
    general: {
      pt: "Não foi possível confirmar que é uma pessoa. Conclua a verificação e tente de novo.",
      en: "We could not confirm you are a person. Complete the check and try again.",
    },
  },
};

// --- Login / logout --------------------------------------------------------

export async function loginAction(_previous: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("auth", 20, 15 * 60 * 1000))) return TOO_MANY;
  if (!(await verifyTurnstile(form, "login"))) return NOT_HUMAN;

  const email = normalizeEmail(field(form, "email"));
  const password = String(form.get("password") ?? "").slice(0, 200);
  // Same message whatever went wrong (unknown email, wrong password, locked):
  // telling them apart would make accounts enumerable.
  const refused: FormState = {
    values: { email },
    errors: { general: { pt: "Email ou password incorretos.", en: "Incorrect email or password." } },
  };

  if (!email || !password) return refused;
  if (await isLocked(email)) return refused;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
    await recordFailure(email);
    return refused;
  }
  await clearFailures(email);
  if (needsRehash(user.passwordHash)) {
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  }

  // Only after the right password, so this tells nothing to someone guessing.
  if (!user.emailVerifiedAt) {
    await sendAccountLink(user, "verify", langOf(form));
    return {
      values: { email },
      errors: {
        general: {
          pt: `Ainda não confirmou o seu email. Enviámos um novo link para ${user.email}: abra-o e depois entre.`,
          en: `You have not confirmed your email yet. We have sent a new link to ${user.email}: open it, then sign in.`,
        },
      },
    };
  }

  // Session fixation: any previous session is destroyed before the new one.
  await endSession();
  await startSession(user.id);

  const next = safeNextPath(form.get("next"));
  if (next) redirect(next);
  redirect(user.role === "CUSTOMER" ? "/account" : "/admin");
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

// --- Registration ---------------------------------------------------------

export async function registerAction(_previous: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("auth", 20, 15 * 60 * 1000))) return TOO_MANY;
  if (!(await verifyTurnstile(form, "signup"))) return NOT_HUMAN;

  const values = {
    name: field(form, "name", 120),
    email: normalizeEmail(field(form, "email")),
    phone: field(form, "phone", 40),
    nif: field(form, "nif", 20),
    order: field(form, "order", 40),
    t: field(form, "t", 200),
  };
  const password = String(form.get("password") ?? "");
  const errors: Record<string, Bilingual> = {};

  if (values.name.length < 2) errors.name = { pt: "Indique o seu nome.", en: "Enter your name." };
  if (!isValidEmail(values.email)) errors.email = { pt: "Email inválido.", en: "Invalid email." };
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = PASSWORD_TOO_SHORT;
  const phone = values.phone ? normalizePhone(values.phone) : null;
  if (values.phone && !phone) errors.phone = { pt: "Número de telefone inválido.", en: "Invalid phone number." };
  const nif = normalizeNif(values.nif);
  if (nif && !isValidNif(nif)) errors.nif = { pt: "NIF inválido.", en: "Invalid NIF." };
  if (Object.keys(errors).length > 0) return { errors, values };

  const existing = await prisma.user.findUnique({ where: { email: values.email } });
  if (existing && !existing.passwordHash) {
    // Made at checkout. Setting a password here would let whoever typed this
    // email into the form in; the activation link goes to the owner instead.
    await sendAccountLink(existing, "activate", langOf(form));
    return {
      message: {
        pt: `Já existe uma conta com este email, criada numa compra. Enviámos um link para ${existing.email} para a ativar e escolher a password.`,
        en: `There is already an account with this email, made with an order. We have sent a link to ${existing.email} to activate it and choose a password.`,
      },
    };
  }
  if (existing) {
    return { values, errors: { email: { pt: "Já existe uma conta com este email.", en: "An account with this email already exists." } } };
  }

  // The role NEVER comes from the form: whoever registers is a customer.
  const user = await prisma.user.create({
    data: {
      name: values.name,
      email: values.email,
      passwordHash: await hashPassword(password),
      phone,
      nif,
      newsletter: checked(form, "newsletter"),
      newsletterSince: checked(form, "newsletter") ? new Date() : null,
      role: "CUSTOMER",
    },
  });

  await claimGuestOrder(user, values.order, values.t);
  // No session yet: the account works once the email is confirmed.
  await sendAccountLink(user, "verify", langOf(form));
  redirect("/account/login?registered=1");
}

/**
 * Attaches a guest order to the new account, ONLY with its link token. Claiming
 * by email would hand whoever registers with someone else's address that
 * person's order history (addresses, phone, NIF) once they confirm. The token
 * proves access to the inbox the link went to.
 */
async function claimGuestOrder(user: { id: string; email: string }, orderId: string, token: string): Promise<boolean> {
  if (!orderId || !token) return false;
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId || !orderTokenMatches(order.id, token)) return false;
    // A shared token must not glue an order to someone else's account.
    if (order.email !== user.email) return false;
    await prisma.order.update({ where: { id: order.id }, data: { userId: user.id } });
    return true;
  } catch (error) {
    console.error("[account] claim failed:", (error as Error).message);
    return false;
  }
}

// --- Password recovery ----------------------------------------------------

export async function forgotPasswordAction(_previous: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("auth", 20, 15 * 60 * 1000))) return TOO_MANY;
  if (!(await verifyTurnstile(form, "forgot"))) return NOT_HUMAN;

  const email = normalizeEmail(field(form, "email"));
  const lang = langOf(form);
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;

  if (user?.active) {
    // A new request invalidates older ones.
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
    const { token, hash } = generateToken();
    await prisma.passwordResetToken.create({
      data: { tokenHash: hash, userId: user.id, expiresAt: new Date(Date.now() + config.passwordResetMaxAgeMs) },
    });
    const link = `${config.appUrl}/account/reset/${token}`;
    const en = lang === "en";
    const title = en ? "Password reset" : "Recuperação de password";
    try {
      await sendEmail({
        to: user.email,
        subject: `${title} · Lagar de Azeite de Cossourado`,
        text: en
          ? `Hello ${user.name},\n\nTo set a new password, open the link below (valid for 1 hour):\n\n${link}\n\nIf you did not ask for this, ignore this email.`
          : `Olá ${user.name},\n\nPara definir uma nova password, abra o link abaixo (válido durante 1 hora):\n\n${link}\n\nSe não foi você que pediu, ignore este email.`,
        ...buttonEmail({
          lang,
          title,
          greeting: en ? `Hello ${user.name},` : `Olá ${user.name},`,
          paragraphs: [
            en
              ? "To set a new password, press the button below. The link is valid for 1 hour."
              : "Para definir uma nova password, carregue no botão abaixo. O link é válido durante 1 hora.",
          ],
          button: { label: en ? "Choose a new password" : "Definir nova password", url: link },
          note: en ? "If you did not ask for this, ignore this email." : "Se não foi você que pediu, ignore este email.",
        }),
      });
    } catch (error) {
      console.error("[account] reset email failed:", (error as Error).message);
    }
  }

  // Same answer whether the account exists or not.
  return {
    message: {
      pt: "Se existir uma conta com esse email, enviámos um link para definir uma nova password.",
      en: "If an account exists for that email, we have sent a link to set a new password.",
    },
  };
}

async function validResetToken(token: string) {
  return token ? validAccountToken(hashToken(token)) : null;
}

export async function resetPasswordAction(_previous: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("auth", 20, 15 * 60 * 1000))) return TOO_MANY;

  const password = String(form.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { errors: { password: PASSWORD_TOO_SHORT } };

  const row = await validResetToken(String(form.get("token") ?? ""));
  if (!row) {
    return { errors: { general: { pt: "Este link já não é válido. Peça um novo.", en: "This link is no longer valid. Request a new one." } } };
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await hashPassword(password) } }),
    // The link came to this inbox, so the email is confirmed too.
    prisma.user.updateMany({ where: { id: row.userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
  ]);
  // A new password signs out every open session.
  await revokeSessions(row.userId);
  redirect(form.get("activate") === "1" ? "/account/login?activated=1" : "/account/login?reset=1");
}

// --- Profile --------------------------------------------------------------

export async function updateProfileAction(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=/account");

  const values = {
    name: field(form, "name", 120),
    phone: field(form, "phone", 40),
    address: field(form, "address", 200),
    postalCode: field(form, "postalCode", 20),
    city: field(form, "city", 120),
    nif: field(form, "nif", 20),
  };
  const errors: Record<string, Bilingual> = {};
  if (values.name.length < 2) errors.name = { pt: "Indique o seu nome.", en: "Enter your name." };
  const phone = values.phone ? normalizePhone(values.phone) : null;
  if (values.phone && !phone) errors.phone = { pt: "Número de telefone inválido.", en: "Invalid phone number." };
  const postalCode = values.postalCode ? normalizePostalCode(values.postalCode) : null;
  if (values.postalCode && !postalCode) errors.postalCode = { pt: "Código postal inválido (1234-567).", en: "Invalid postal code (1234-567)." };
  const nif = normalizeNif(values.nif);
  if (nif && !isValidNif(nif)) errors.nif = { pt: "NIF inválido.", en: "Invalid NIF." };
  if (Object.keys(errors).length > 0) return { errors, values };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: values.name,
      phone,
      address: values.address || null,
      postalCode,
      city: values.city || null,
      nif,
      newsletter: checked(form, "newsletter"),
      // A profile save with the box still ticked is not a new consent: keep its date.
      newsletterSince: checked(form, "newsletter") ? (user.newsletter ? user.newsletterSince : new Date()) : null,
    },
  });
  return { message: { pt: "Perfil atualizado.", en: "Profile updated." } };
}

export async function changePasswordAction(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/account/login?next=/account");
  if (!(await rateLimit("auth", 20, 15 * 60 * 1000))) return TOO_MANY;

  const current = String(form.get("currentPassword") ?? "");
  const next = String(form.get("newPassword") ?? "");
  if (!user.passwordHash || !(await verifyPassword(current, user.passwordHash))) {
    return { errors: { currentPassword: { pt: "Password atual incorreta.", en: "Current password is incorrect." } } };
  }
  if (next.length < MIN_PASSWORD_LENGTH) return { errors: { newPassword: PASSWORD_TOO_SHORT } };

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  // Sign out everywhere, then reopen only this session.
  await revokeSessions(user.id);
  await startSession(user.id);
  return { message: { pt: "Password alterada. As outras sessões foram terminadas.", en: "Password changed. Your other sessions were signed out." } };
}
