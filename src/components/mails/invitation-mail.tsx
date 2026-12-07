import { Button, Heading, Link, Section, Text } from "@react-email/components";

import { MailLayout, mailStyles } from "./mail-layout";

export type InvitationMailProps = {
  acceptUrl: string;
  /** Prazo legível, ex.: "domingo, 9 de dezembro de 2026, 18:30". */
  expiresAt: string;
  /** Tempo restante legível, ex.: "48 horas". */
  expiresIn: string;
  inviteeEmail: string;
  inviterEmail: string;
  inviterName: string;
  organizationName: string;
  roleDescription: string;
  roleLabel: string;
};

export function InvitationMail({
  acceptUrl,
  expiresAt,
  expiresIn,
  inviteeEmail,
  inviterEmail,
  inviterName,
  organizationName,
  roleDescription,
  roleLabel,
}: InvitationMailProps) {
  return (
    <MailLayout
      preview={`${inviterName} convidou você para ${organizationName} como ${roleLabel}`}
    >
      <Heading as="h1" style={mailStyles.heading}>
        {inviterName} convidou você para {organizationName}
      </Heading>
      <Text style={mailStyles.text}>
        Você foi convidado para participar da instituição{" "}
        <strong>{organizationName}</strong> no CLaaS, a plataforma de
        laboratórios práticos em nuvem.
      </Text>

      <table
        cellPadding={0}
        cellSpacing={0}
        role="presentation"
        style={{
          backgroundColor: "#fafafa",
          border: "1px solid #e4e4e7",
          borderRadius: "8px",
          margin: "0 0 24px",
          padding: "10px 16px",
          width: "100%",
        }}
      >
        <tbody>
          <Detail label="Instituição" value={organizationName} />
          <Detail
            label="Convidado por"
            value={`${inviterName} (${inviterEmail})`}
          />
          <Detail
            label="Seu papel"
            value={
              roleDescription ? `${roleLabel} — ${roleDescription}` : roleLabel
            }
          />
          <Detail label="Convite para" value={inviteeEmail} />
          <Detail label="Válido até" value={`${expiresAt} (${expiresIn})`} />
        </tbody>
      </table>

      <Section style={{ margin: "0 0 24px", textAlign: "center" }}>
        <Button href={acceptUrl} style={mailStyles.button}>
          Ver convite
        </Button>
      </Section>

      <Text style={mailStyles.muted}>
        Para aceitar, entre no CLaaS com o e-mail{" "}
        <strong>{inviteeEmail}</strong>. Se o botão não funcionar, copie e cole
        este endereço no navegador:
      </Text>
      <Text style={{ ...mailStyles.muted, wordBreak: "break-all" }}>
        <Link href={acceptUrl} style={{ color: "#52525b" }}>
          {acceptUrl}
        </Link>
      </Text>
    </MailLayout>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <tr>
      <td
        style={{
          ...mailStyles.muted,
          padding: "6px 16px 6px 0",
          verticalAlign: "top",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </td>
      <td
        style={{
          color: "#18181b",
          fontSize: "14px",
          lineHeight: "20px",
          padding: "6px 0",
        }}
      >
        {value}
      </td>
    </tr>
  );
}
