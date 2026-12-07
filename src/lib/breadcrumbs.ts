export type Crumb = { href?: string; label: string };

export type EntityNames = {
  course?: null | string;
  lab?: null | string;
  lesson?: null | string;
};

const PAGE_LABELS: Record<string, string> = {
  assertions: "Validações",
  forum: "Fórum",
  hints: "Dicas",
  members: "Membros",
  settings: "Configurações",
  terminal: "Terminal",
};

/**
 * Monta a trilha de navegação a partir dos segmentos da rota. O último item
 * (página atual) não recebe link.
 */
export function buildBreadcrumbs(
  organization: { id: string; name: string },
  segments: string[] = [],
  names: EntityNames = {},
): Crumb[] {
  const base = `/organizations/${organization.id}`;
  const crumbs: Crumb[] = [{ href: base, label: organization.name }];
  let path = base;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    path += `/${segment}`;

    if (segment === "courses") {
      crumbs.push({ href: path, label: "Cursos" });
    } else if (segment === "lessons" || segment === "labs") {
      // Não há páginas de listagem para esses segmentos: o crumb é a própria entidade.
      const id = segments[++i];
      if (id === undefined) break;
      path += `/${id}`;
      const key = segment === "lessons" ? "lesson" : "lab";
      const fallback = segment === "lessons" ? "Aula" : "Laboratório";
      crumbs.push({ href: path, label: names[key] ?? fallback });
    } else if (i > 0 && segments[i - 1] === "courses") {
      crumbs.push({ href: path, label: names.course ?? "Curso" });
    } else if (PAGE_LABELS[segment]) {
      crumbs.push({ href: path, label: PAGE_LABELS[segment] });
    }
  }

  const last = crumbs.at(-1);
  if (last) delete last.href;
  return crumbs;
}

/** Ids presentes nos segmentos da URL após `/organizations/[organizationId]`. */
export function parseSegments(segments: string[] = []) {
  const ids: { courseId?: string; labId?: string; lessonId?: string } = {};
  for (let i = 0; i < segments.length - 1; i++) {
    if (segments[i] === "courses") ids.courseId = segments[i + 1];
    if (segments[i] === "lessons") ids.lessonId = segments[i + 1];
    if (segments[i] === "labs") ids.labId = segments[i + 1];
  }
  return ids;
}
