export type TerraformDiagnostic = {
  code: string;
  column: number;
  line: number;
  message: string;
  severity: TerraformDiagnosticSeverity;
};

export type TerraformDiagnosticSeverity = "error" | "info" | "warning";

const blockHeaderPattern =
  /^(terraform|provider|resource|data|module|variable|output|locals|moved|import|check)\b/;

export function formatTerraformBlueprint(source: string): string {
  let depth = 0;
  return source
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (trimmed.startsWith("}")) depth = Math.max(0, depth - 1);
      const formatted = `${"  ".repeat(depth)}${trimmed}`;
      if (trimmed.endsWith("{")) depth += 1;
      return formatted;
    })
    .join("\n")
    .trimEnd();
}

export function validateTerraformBlueprint(
  source: string,
): TerraformDiagnostic[] {
  const diagnostics: TerraformDiagnostic[] = [];
  const lines = source.split(/\r?\n/);
  let braceDepth = 0;
  let inBlockComment = false;
  let quoteOpen = false;

  if (!source.trim()) {
    diagnostics.push({
      code: "TF001",
      column: 1,
      line: 1,
      message: "O blueprint Terraform não pode estar vazio.",
      severity: "error",
    });
    return diagnostics;
  }

  lines.forEach((rawLine, index) => {
    const line = index + 1;
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    if (inBlockComment) {
      if (trimmed.includes("*/")) inBlockComment = false;
      return;
    }
    if (trimmed.startsWith("/*")) {
      inBlockComment = !trimmed.includes("*/");
      return;
    }
    if (trimmed.startsWith("#") || trimmed.startsWith("//")) return;

    if (trimmed.endsWith("=") && !trimmed.includes("=>")) {
      diagnostics.push({
        code: "TF002",
        column: rawLine.indexOf("=") + 2,
        line,
        message: "Atribuição sem valor.",
        severity: "error",
      });
    }

    const withoutComments = rawLine
      .replace(/(["']).*?\1/g, "")
      .replace(/#.*/, "");
    for (const character of withoutComments) {
      if (character === "{") braceDepth += 1;
      if (character === "}") braceDepth -= 1;
      if (braceDepth < 0) {
        diagnostics.push({
          code: "TF003",
          column: Math.max(1, rawLine.indexOf("}") + 1),
          line,
          message: "Chave de fechamento sem um bloco correspondente.",
          severity: "error",
        });
        braceDepth = 0;
      }
    }

    const quoteCount = (rawLine.match(/(?<!\\)"/g) ?? []).length;
    quoteOpen = quoteCount % 2 === 1 ? !quoteOpen : quoteOpen;
    if (quoteOpen && !rawLine.includes("${")) {
      diagnostics.push({
        code: "TF004",
        column: 1,
        line,
        message: "Aspas não fechadas nesta linha.",
        severity: "error",
      });
      quoteOpen = false;
    }

    if (
      !rawLine.match(
        /^\s*(#|\/\/|\/\*|\}|\w[\w-]*(\s+"[^"]*")*(\s*=|\s*\{|\s*$))/,
      )
    ) {
      diagnostics.push({
        code: "TF005",
        column: 1,
        line,
        message: "Sintaxe não reconhecida; use um bloco ou uma atribuição HCL.",
        severity: "warning",
      });
    }

    if (trimmed.endsWith("{") && !blockHeaderPattern.test(trimmed)) {
      diagnostics.push({
        code: "TF006",
        column: rawLine.indexOf(trimmed) + 1,
        line,
        message: "Bloco Terraform desconhecido.",
        severity: "warning",
      });
    }
  });

  if (braceDepth > 0) {
    diagnostics.push({
      code: "TF007",
      column: 1,
      line: lines.length,
      message: `${braceDepth} bloco(s) não possuem chave de fechamento.`,
      severity: "error",
    });
  }

  if (!/^\s*terraform\s*\{/m.test(source)) {
    diagnostics.push({
      code: "TF008",
      column: 1,
      line: 1,
      message: "Nenhum bloco terraform encontrado.",
      severity: "info",
    });
  }

  return diagnostics;
}
