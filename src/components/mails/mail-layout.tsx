import type { CSSProperties, ReactNode } from "react";

import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export const mailStyles = {
  button: {
    backgroundColor: "#18181b",
    borderRadius: "6px",
    color: "#ffffff",
    display: "inline-block",
    fontSize: "15px",
    fontWeight: 600,
    padding: "12px 24px",
    textDecoration: "none",
  },
  heading: {
    color: "#18181b",
    fontSize: "22px",
    fontWeight: 700,
    lineHeight: "30px",
    margin: "0 0 12px",
  },
  muted: { color: "#71717a", fontSize: "13px", lineHeight: "20px" },
  text: {
    color: "#3f3f46",
    fontSize: "15px",
    lineHeight: "24px",
    margin: "0 0 16px",
  },
} satisfies Record<string, CSSProperties>;

/** Casca comum dos e-mails: marca, conteúdo e rodapé. */
export function MailLayout({
  children,
  preview,
}: {
  children: ReactNode;
  preview: string;
}) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: "#f4f4f5",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          margin: 0,
          padding: "32px 12px",
        }}
      >
        <Container
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e4e4e7",
            borderRadius: "12px",
            maxWidth: "520px",
            padding: "32px",
          }}
        >
          <Text
            style={{
              color: "#18181b",
              fontSize: "18px",
              fontWeight: 700,
              letterSpacing: "-0.01em",
              margin: "0 0 24px",
            }}
          >
            CLaaS
          </Text>
          <Section>{children}</Section>
          <Hr style={{ borderColor: "#e4e4e7", margin: "28px 0 16px" }} />
          <Text style={mailStyles.muted}>
            Se você não esperava este e-mail, pode ignorá-lo com segurança.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
