import { render } from "@react-email/render";
import { expect, test } from "bun:test";

import { optionalInternalPath } from "@/validations/auth.validation";

import { InvitationMail, MagicLinkMail } from ".";

const invitation = {
  acceptUrl: "https://claas.test/organizations/invitation/abc",
  expiresAt: "quarta-feira, 9 de dezembro de 2026, 18:30",
  expiresIn: "48 horas",
  inviteeEmail: "aluno@escola.edu.br",
  inviterEmail: "prof@escola.edu.br",
  inviterName: "Ana Souza",
  organizationName: "Escola Exemplo",
  roleDescription: "Acessa os laboratórios dos cursos.",
  roleLabel: "Aluno",
};

test("invitation mail shows organization, inviter, role, expiry and link", async () => {
  const html = await render(<InvitationMail {...invitation} />);
  for (const text of [
    "Escola Exemplo",
    "Ana Souza",
    "prof@escola.edu.br",
    "Aluno",
    "Acessa os laboratórios dos cursos.",
    "aluno@escola.edu.br",
    "48 horas",
    'href="https://claas.test/organizations/invitation/abc"',
  ]) {
    expect(html).toContain(text);
  }
});

test("invitation mail escapes untrusted names", async () => {
  const html = await render(
    <InvitationMail
      {...invitation}
      inviterName={'<script>alert("x")</script>'}
      organizationName="<img src=x onerror=alert(1)>"
    />,
  );
  expect(html).not.toContain("<script>alert");
  expect(html).not.toContain("<img src=x");
});

test("magic link mail shows the link and its validity", async () => {
  const html = await render(
    <MagicLinkMail expiresInMinutes={5} magicLink="https://claas.test/m?t=1" />,
  );
  expect(html).toContain("https://claas.test/m?t=1");
  expect(html).toContain("5 minutos");
});

test("callbackURL only accepts internal paths", () => {
  const parse = (value?: string) => optionalInternalPath.parse(value);
  expect(parse("/organizations/invitation/abc")).toBe(
    "/organizations/invitation/abc",
  );
  for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "x"]) {
    expect(parse(bad)).toBeUndefined();
  }
  expect(parse(undefined)).toBeUndefined();
});
