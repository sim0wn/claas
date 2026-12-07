"use client";

import { CheckCircle2, FileCode2, WandSparkles, XCircle } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import type { TerraformDiagnostic } from "@/lib/terraform/diagnostics";

import { Button, CodeEditor } from "@/components/ui";

export function TerraformBlueprintEditor({
  defaultValue,
  name = "blueprint",
}: {
  defaultValue: string;
  name?: string;
}) {
  const { organizationId } = useParams<{ organizationId: string }>();
  const [value, setValue] = useState(defaultValue);
  const [diagnostics, setDiagnostics] = useState<TerraformDiagnostic[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  const runDiagnostics = async (mode: "format" | "validate") => {
    setIsBusy(true);
    try {
      const response = await fetch("/api/terraform/diagnostics", {
        body: JSON.stringify({ mode, organizationId, source: value }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      if (!response.ok) {
        toast.error("Não foi possível analisar o modelo Terraform.");
        return;
      }
      const result = (await response.json()) as {
        diagnostics: TerraformDiagnostic[];
        formatted?: string;
      };
      if (result.formatted !== undefined) setValue(result.formatted);
      setDiagnostics(result.diagnostics);
    } catch {
      toast.error("Não foi possível analisar o modelo Terraform.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <input name={name} type="hidden" value={value} />
      <div className="flex flex-wrap items-center gap-1">
        <Button
          disabled={isBusy}
          onClick={() => runDiagnostics("format")}
          size="sm"
          type="button"
          variant="ghost"
        >
          <WandSparkles className="size-3.5" /> Formatar
        </Button>
        <Button
          disabled={isBusy}
          onClick={() => runDiagnostics("validate")}
          size="sm"
          type="button"
          variant="ghost"
        >
          <CheckCircle2 className="size-3.5" /> Validar
        </Button>
        <span className="ml-auto px-2 text-xs text-muted-foreground">
          HCL · Ctrl+Space autocomplete · Ctrl+F buscar
        </span>
      </div>
      <CodeEditor
        aria-label="Modelo Terraform"
        className="h-80"
        diagnostics={diagnostics}
        language="hcl"
        onValueChange={(next) => {
          setValue(next);
          setDiagnostics([]);
        }}
        value={value}
      />
      {diagnostics.length > 0 && (
        <div className="space-y-1 rounded-md border p-2 text-xs">
          {diagnostics.map((diagnostic, index) => (
            <div className="flex items-start gap-2" key={index}>
              {diagnostic.severity === "error" ? (
                <XCircle className="mt-0.5 size-3.5 text-destructive" />
              ) : (
                <FileCode2 className="mt-0.5 size-3.5 text-amber-500" />
              )}
              <span>
                <strong>
                  Linha {diagnostic.line}:{diagnostic.column}
                </strong>{" "}
                {diagnostic.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
