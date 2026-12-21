"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { SendHorizontal } from "lucide-react";
import { T, useLang } from "@/components/lang-provider";
import { sendContactMessage } from "@/app/contact/actions";
import { Turnstile } from "@/components/turnstile";

export function ContactForm() {
  const { t } = useLang();
  const formRef = useRef<HTMLFormElement>(null);
  const [status, sendAction, pending] = useActionState(
    sendContactMessage,
    "idle",
  );

  // Clear the fields only after the message is sent, so a failed send keeps the text.
  useEffect(() => {
    if (status === "sent") formRef.current?.reset();
  }, [status]);

  return (
    <form
      ref={formRef}
      className="contact-form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => sendAction(data));
      }}
    >
      {/* Hidden from people; bots fill it in. */}
      <input
        className="contact-trap"
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      <div className="contact-field">
        <label htmlFor="contact-name">
          <T pt="Nome" en="Name" />
        </label>
        <input
          id="contact-name"
          name="name"
          type="text"
          required
          maxLength={200}
          autoComplete="name"
          placeholder={t("O seu nome", "Your name")}
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-email">
          <T pt="O seu email" en="Your email" />
        </label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          placeholder="exemplo@email.com"
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-message">
          <T pt="Mensagem" en="Message" />
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={6}
          required
          maxLength={5000}
          placeholder={t(
            "Escreva aqui a sua mensagem",
            "Write your message here"
          )}
        />
      </div>
      <div className="contact-form-end">
        <div className="contact-note">
          <p className="contact-note-label">
            <T pt="Compras" en="Buying" />
          </p>
          <p>
            <T
              pt="Compre na nossa loja online, com entrega em Portugal continental ou levantamento no lagar. Para a Madeira, os Açores ou o estrangeiro, escreva-nos."
              en="Buy in our online shop, with delivery in mainland Portugal or pickup at the mill. For Madeira, the Azores or abroad, write to us."
            />
          </p>
        </div>
        {/* Token used once per send: reset each time a send starts or ends. */}
        <Turnstile action="contact" resetKey={pending} />
        <button type="submit" className="contact-button" disabled={pending}>
          {pending ? (
            <T pt="A enviar…" en="Sending…" />
          ) : (
            <T pt="Enviar mensagem" en="Send message" />
          )}
          <SendHorizontal size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <p
        className="contact-status"
        role="status"
        data-status={status}
      >
        {status === "sent" && (
          <T
            pt="Obrigado. Recebemos a sua mensagem e respondemos em breve."
            en="Thank you. We have your message and will reply soon."
          />
        )}
        {status === "invalid" && (
          <T
            pt="Preencha o nome, um email válido e a mensagem."
            en="Fill in your name, a valid email and your message."
          />
        )}
        {status === "limited" && (
          <T
            pt="Já nos enviou várias mensagens. Aguarde uns minutos ou ligue-nos."
            en="You have sent us several messages. Wait a few minutes or call us."
          />
        )}
        {status === "not-human" && (
          <T
            pt="Não foi possível confirmar que é uma pessoa. Conclua a verificação e tente de novo."
            en="We could not confirm you are a person. Complete the check and try again."
          />
        )}
        {status === "error" && (
          <T
            pt="Não foi possível enviar a mensagem. Tente de novo ou ligue-nos."
            en="We could not send your message. Try again or call us."
          />
        )}
      </p>
    </form>
  );
}
