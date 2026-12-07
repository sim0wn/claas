/**
 * Regras dos arquivos de inicialização de um laboratório. Sem imports de servidor:
 * o mesmo código valida o formulário (cliente) e a ação (servidor).
 */

export type LabFileInput = {
  content: string;
  kind: LabFileKind;
  name: string;
};

export type LabFileKind = (typeof LAB_FILE_KINDS)[number];

export const LAB_FILE_KINDS = ["bash", "powershell"] as const;

export const LAB_FILE_KIND_LABELS: Record<LabFileKind, string> = {
  bash: "Bash",
  powershell: "PowerShell",
};

export const LAB_FILE_EXTENSIONS: Record<LabFileKind, readonly string[]> = {
  bash: [".sh", ".bash"],
  powershell: [".ps1"],
};

export const LAB_FILE_LIMITS = {
  blueprintBytes: 256 * 1024,
  fileBytes: 64 * 1024,
  files: 10,
  nameLength: 63,
  totalBytes: 256 * 1024,
} as const;

/** Nomes que o Terraform ou o runner usam na raiz do workspace. */
const RESERVED_NAMES = [
  "main.tf",
  "main.tf.json",
  "terraform.tfstate",
  "terraform.tfstate.backup",
] as const;

const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function defaultFileFor(
  kind: LabFileKind,
  existingNames: readonly string[] = [],
): LabFileInput {
  const extension = LAB_FILE_EXTENSIONS[kind][0];
  const base = "setup";
  let name = `${base}${extension}`;
  for (let index = 2; existingNames.includes(name); index++) {
    name = `${base}-${index}${extension}`;
  }
  return {
    content:
      kind === "bash"
        ? "#!/bin/bash\nset -euo pipefail\n\n"
        : "$ErrorActionPreference = 'Stop'\n\n",
    kind,
    name,
  };
}

/** Normaliza o conteúdo antes de salvar (scripts bash não toleram CRLF). */
export function normalizeFileContent(file: LabFileInput): string {
  return file.kind === "bash"
    ? file.content.replace(/\r\n?/g, "\n")
    : file.content;
}

/** Troca a extensão do nome ao mudar o tipo, preservando o restante. */
export function renameForKind(name: string, kind: LabFileKind): string {
  const extensions = LAB_FILE_EXTENSIONS[kind];
  if (extensions.some((extension) => name.toLowerCase().endsWith(extension))) {
    return name;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return `${stem}${extensions[0]}`;
}

/** Erro de um nome de arquivo isolado, ou `undefined` se válido. */
export function validateFileName(
  name: string,
  kind: LabFileKind,
): string | undefined {
  if (!name) return "Informe o nome do arquivo.";
  if (name.length > LAB_FILE_LIMITS.nameLength) {
    return `O nome deve ter no máximo ${LAB_FILE_LIMITS.nameLength} caracteres.`;
  }
  if (!NAME_PATTERN.test(name) || name.includes("..")) {
    return "Use apenas letras, números, ponto, hífen e sublinhado (sem pastas).";
  }
  const lower = name.toLowerCase();
  if (RESERVED_NAMES.some((reserved) => lower === reserved)) {
    return "Este nome é reservado pelo Terraform.";
  }
  if (!LAB_FILE_EXTENSIONS[kind].some((ext) => lower.endsWith(ext))) {
    return `Arquivos ${LAB_FILE_KIND_LABELS[kind]} devem terminar em ${LAB_FILE_EXTENSIONS[kind].join(" ou ")}.`;
  }
  return undefined;
}

/**
 * Valida a lista completa. Retorna os erros por posição (`index`) mais os
 * erros gerais da lista (`list`).
 */
export function validateLabFiles(files: readonly LabFileInput[]): {
  byIndex: Map<number, string>;
  list: string[];
} {
  const byIndex = new Map<number, string>();
  const list: string[] = [];

  if (files.length > LAB_FILE_LIMITS.files) {
    list.push(`Use no máximo ${LAB_FILE_LIMITS.files} arquivos.`);
  }

  const seen = new Set<string>();
  let total = 0;
  files.forEach((file, index) => {
    const nameError = validateFileName(file.name, file.kind);
    const bytes = new TextEncoder().encode(file.content).length;
    total += bytes;

    let error = nameError;
    if (!error && seen.has(file.name.toLowerCase())) {
      error = "Já existe um arquivo com este nome.";
    }
    if (!error && file.content.includes("\0")) {
      error = "O conteúdo não pode conter bytes nulos.";
    }
    if (!error && bytes > LAB_FILE_LIMITS.fileBytes) {
      error = `O arquivo excede ${LAB_FILE_LIMITS.fileBytes / 1024} KiB.`;
    }
    seen.add(file.name.toLowerCase());
    if (error) byIndex.set(index, error);
  });

  if (total > LAB_FILE_LIMITS.totalBytes) {
    list.push(
      `Os arquivos somam mais de ${LAB_FILE_LIMITS.totalBytes / 1024} KiB.`,
    );
  }

  return { byIndex, list };
}
