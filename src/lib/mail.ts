import type { ReactElement } from "react";

import { createLogger } from "./logger";
import { resend } from "./resend";

const log = createLogger("mail");

export const MAIL_FROM = "CLaaS <noreply@claas.sim0wn.rocks>";

/** Remove quebras de linha (evita injeção de cabeçalhos) em textos usados no assunto. */
export const singleLine = (value: string) =>
  value.replaceAll(/[\r\n]+/g, " ").trim();

/**
 * Envia um e-mail pelo Resend. O SDK devolve `{ error }` em vez de lançar, então
 * a falha é convertida em exceção para o chamador decidir o que fazer.
 */
export async function sendMail({
  react,
  subject,
  to,
}: {
  react: ReactElement;
  subject: string;
  to: string;
}): Promise<void> {
  const { error } = await resend.emails.send({
    from: MAIL_FROM,
    react,
    subject: singleLine(subject),
    to,
  });
  if (error) {
    log.error({ err: error, to }, "failed to send email via Resend");
    throw new Error("Não foi possível enviar o e-mail.");
  }
}
