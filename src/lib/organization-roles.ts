/** Papéis de membro de uma instituição, como exibidos aos usuários. */
export const ORGANIZATION_ROLES = {
  admin: {
    description: "Gerencia cursos e laboratórios e avalia as entregas.",
    label: "Professor",
  },
  member: {
    description: "Acessa os laboratórios dos cursos em que for matriculado.",
    label: "Aluno",
  },
} as const;

export function organizationRole(role: string) {
  return (
    ORGANIZATION_ROLES[role as keyof typeof ORGANIZATION_ROLES] ?? {
      description: "",
      label: role,
    }
  );
}
