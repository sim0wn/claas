"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type CodeEditorDiagnostic = {
  column: number;
  line: number;
  message: string;
  severity: "error" | "info" | "warning";
};

export type CodeEditorLanguage = "hcl" | "powershell" | "shell";

export type CodeEditorProps = {
  "aria-label"?: string;
  className?: string;
  diagnostics?: readonly CodeEditorDiagnostic[];
  language: CodeEditorLanguage;
  onValueChange?: (value: string) => void;
  readOnly?: boolean;
  value: string;
};

/**
 * Editor de código (CodeMirror 6). A implementação só é baixada quando o
 * componente é renderizado no cliente, para não pesar nas demais rotas.
 */
const CodeEditorImpl = dynamic(() => import("./code-editor-impl"), {
  loading: () => <Skeleton className="h-full min-h-40 w-full rounded-none" />,
  ssr: false,
});

export function CodeEditor({ className, ...props }: CodeEditorProps) {
  return (
    <div
      className={cn(
        "h-64 overflow-hidden rounded-md border bg-background",
        className,
      )}
      data-slot="code-editor"
    >
      <CodeEditorImpl {...props} />
    </div>
  );
}
