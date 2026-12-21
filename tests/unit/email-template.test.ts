import { expect, it } from "vitest";
import { buttonEmail } from "@/lib/server/email-template";

it("puts the link on a button and escapes customer text", () => {
  const { html, attachments } = buttonEmail({
    lang: "pt",
    title: "Recuperação de password",
    greeting: 'Olá <script>alert("x")</script>,',
    paragraphs: ["Texto"],
    button: { label: "Definir nova password", url: "https://lagar.example/account/reset/abc?x=1&y=2" },
    note: "Nota",
  });
  expect(html).not.toContain("<script>");
  // The logo is inside the email, not fetched from a server.
  expect(html).toContain('src="cid:lagar-logo"');
  expect(attachments[0]).toMatchObject({ content_id: "lagar-logo", filename: "lagar-cossourado.png" });
  expect(html).toContain("Olá &lt;script&gt;");
  expect(html).toMatch(/<a href="https:\/\/lagar\.example\/account\/reset\/abc\?x=1&amp;y=2"[^>]*>Definir nova password<\/a>/);
});
