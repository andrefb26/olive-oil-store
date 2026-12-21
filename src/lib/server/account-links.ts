import "server-only";
import type { User } from "@prisma/client";
import { config } from "./config";
import { sendEmail } from "./email";
import { buttonEmail } from "./email-template";
import { prisma } from "./prisma";
import { generateToken } from "./tokens";

// Email links that prove the customer owns the address:
// - "verify": after registering on the site. Opening it confirms the email.
// - "activate": for an account made at checkout, which has no password yet.
//   It opens the set-password page; saving a password also confirms the email.
// Both reuse the password-reset token table: any of these links proves the
// same thing, access to the inbox.

const LINK_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

type Kind = "verify" | "activate";

export async function sendAccountLink(user: Pick<User, "id" | "name" | "email">, kind: Kind, lang: "pt" | "en") {
  // A new link replaces older ones.
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
  const { token, hash } = generateToken();
  await prisma.passwordResetToken.create({
    data: { tokenHash: hash, userId: user.id, expiresAt: new Date(Date.now() + LINK_MAX_AGE_MS) },
  });
  const link = kind === "verify" ? `${config.appUrl}/account/verify/${token}` : `${config.appUrl}/account/reset/${token}?activate=1`;

  const text = {
    verify: {
      pt: `Olá ${user.name},\n\nPara confirmar o seu email e ativar a sua conta, abra o link abaixo (válido durante 7 dias):\n\n${link}\n\nSe não foi você que criou a conta, ignore este email.`,
      en: `Hello ${user.name},\n\nTo confirm your email and activate your account, open the link below (valid for 7 days):\n\n${link}\n\nIf you did not create this account, ignore this email.`,
    },
    activate: {
      pt: `Olá ${user.name},\n\nObrigado pela sua encomenda. Criámos uma conta com este email para poder acompanhar as suas encomendas num só sítio. Para a ativar, confirme o email e escolha uma password no link abaixo (válido durante 7 dias):\n\n${link}\n\nSe não quiser usar a conta, pode ignorar este email.`,
      en: `Hello ${user.name},\n\nThank you for your order. We have made an account with this email so you can follow your orders in one place. To activate it, confirm your email and choose a password at the link below (valid for 7 days):\n\n${link}\n\nIf you do not want to use the account, you can ignore this email.`,
    },
  }[kind][lang];
  const subject = {
    verify: { pt: "Confirme o seu email", en: "Confirm your email" },
    activate: { pt: "Ative a sua conta", en: "Activate your account" },
  }[kind][lang];

  const email = buttonEmail({
    lang,
    title: subject,
    greeting: lang === "en" ? `Hello ${user.name},` : `Olá ${user.name},`,
    paragraphs: {
      verify: {
        pt: ["Para confirmar o seu email e ativar a sua conta, carregue no botão abaixo. O link é válido durante 7 dias."],
        en: ["To confirm your email and activate your account, press the button below. The link is valid for 7 days."],
      },
      activate: {
        pt: [
          "Obrigado pela sua encomenda. Criámos uma conta com este email para poder acompanhar as suas encomendas num só sítio.",
          "Para a ativar, confirme o email e escolha uma password. O link é válido durante 7 dias.",
        ],
        en: [
          "Thank you for your order. We have made an account with this email so you can follow your orders in one place.",
          "To activate it, confirm your email and choose a password. The link is valid for 7 days.",
        ],
      },
    }[kind][lang],
    button: {
      label: { verify: { pt: "Confirmar email", en: "Confirm email" }, activate: { pt: "Ativar conta", en: "Activate account" } }[kind][lang],
      url: link,
    },
    note: {
      verify: { pt: "Se não foi você que criou a conta, ignore este email.", en: "If you did not create this account, ignore this email." },
      activate: { pt: "Se não quiser usar a conta, pode ignorar este email.", en: "If you do not want to use the account, you can ignore this email." },
    }[kind][lang],
  });

  try {
    await sendEmail({ to: user.email, subject: `${subject} · Lagar de Azeite de Cossourado`, text, ...email });
  } catch (error) {
    console.error(`[account] ${kind} email failed:`, (error as Error).message);
  }
}

/** A link from sendAccountLink or a password reset that can still be used. */
export async function validAccountToken(tokenHash: string) {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}
