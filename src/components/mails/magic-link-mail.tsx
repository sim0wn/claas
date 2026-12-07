import { Button, Heading, Link, Section, Text } from "@react-email/components";

import { MailLayout, mailStyles } from "./mail-layout";

export function MagicLinkMail({
  expiresInMinutes,
  magicLink,
}: {
  expiresInMinutes: number;
  magicLink: string;
}) {
  return (
    <MailLayout preview="Seu link de acesso ao CLaaS">
      <Heading as="h1" style={mailStyles.heading}>
        Seu link de acesso
      </Heading>
      <Text style={mailStyles.text}>
        Use o botão abaixo para entrar no CLaaS. O link é de uso único e vale
        por <strong>{`${expiresInMinutes} minutos`}</strong>.
      </Text>

      <Section style={{ margin: "0 0 24px", textAlign: "center" }}>
        <Button href={magicLink} style={mailStyles.button}>
          Acessar o CLaaS
        </Button>
      </Section>

      <Text style={mailStyles.muted}>
        Se o botão não funcionar, copie e cole este endereço no navegador:
      </Text>
      <Text style={{ ...mailStyles.muted, wordBreak: "break-all" }}>
        <Link href={magicLink} style={{ color: "#52525b" }}>
          {magicLink}
        </Link>
      </Text>
    </MailLayout>
  );
}
