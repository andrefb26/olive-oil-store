import "server-only";
import { EMAIL_LOGO_PNG_BASE64 } from "./email-logo";
import type { EmailAttachment } from "./email";

// HTML for emails with one call to action. Email apps ignore stylesheets and
// modern CSS, so the layout is tables with inline styles and hex colours
// (the site's olive, gold and cream). The plain-text version stays alongside.

const OLIVE = "#2a4618";
const GOLD = "#ca9d42";
const CREAM = "#f8f5ec";
const CREAM_DARK = "#ede7db";
const INK = "#25170c";
const INK_LIGHT = "#625245";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Helvetica Neue', Arial, sans-serif";
// The logo travels inside the email as an inline attachment, referenced by this id.
const LOGO_ID = "lagar-logo";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function buttonEmail({
  lang,
  title,
  greeting,
  paragraphs,
  button,
  note,
}: {
  lang: "pt" | "en";
  title: string;
  greeting: string;
  paragraphs: string[];
  button: { label: string; url: string };
  note: string;
}): { html: string; attachments: EmailAttachment[] } {
  const url = escapeHtml(button.url);
  const fallback =
    lang === "en" ? "If the button does not work, copy this address into your browser:" : "Se o botão não funcionar, copie este endereço para o navegador:";
  const p = (text: string, extra = "") =>
    `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${INK};${extra}">${escapeHtml(text)}</p>`;

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:${CREAM_DARK};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM_DARK};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${CREAM};border-radius:6px;border-top:4px solid ${GOLD};">
      <tr><td align="center" style="padding:32px 32px 8px;">
        <img src="cid:${LOGO_ID}" width="150" alt="Lagar de Azeite de Cossourado" style="display:block;width:150px;max-width:100%;height:auto;border:0;font-family:${SERIF};font-size:20px;color:${OLIVE};">
      </td></tr>
      <tr><td style="padding:16px 40px 8px;">
        <h1 style="margin:0 0 20px;font-family:${SERIF};font-size:28px;font-weight:normal;line-height:1.25;color:${INK};">${escapeHtml(title)}</h1>
        ${p(greeting)}
        ${paragraphs.map((text) => p(text)).join("\n        ")}
      </td></tr>
      <tr><td align="center" style="padding:8px 40px 24px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td align="center" bgcolor="${OLIVE}" style="border-radius:4px;">
            <a href="${url}" target="_blank" style="display:inline-block;padding:14px 32px;font-family:${SANS};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:4px;">${escapeHtml(button.label)}</a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:0 40px 32px;">
        ${p(note, `color:${INK_LIGHT};font-size:14px;`)}
        <p style="margin:0;font-family:${SANS};font-size:12px;line-height:1.5;color:${INK_LIGHT};">${fallback}<br><a href="${url}" style="color:${OLIVE};word-break:break-all;">${url}</a></p>
      </td></tr>
    </table>
    <p style="margin:20px 0 0;font-family:${SERIF};font-size:13px;color:${INK_LIGHT};">Lagar de Azeite de Cossourado</p>
  </td></tr>
</table>
</body>
</html>`;
  return { html, attachments: [{ filename: "lagar-cossourado.png", content: EMAIL_LOGO_PNG_BASE64, content_id: LOGO_ID }] };
}
