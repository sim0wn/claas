"use client";

import {
  CheckCircle2,
  ChevronDown,
  Code2,
  FileCode2,
  Search,
  WandSparkles,
  XCircle,
} from "lucide-react";
import { useParams } from "next/navigation";
import {
  type ChangeEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import type { TerraformDiagnostic } from "@/lib/terraform/diagnostics";

import { Button, Input } from "@/components/ui";

const keywords = [
  "resource",
  "data",
  "variable",
  "output",
  "provider",
  "module",
  "terraform",
  "locals",
  "required_providers",
  "source",
  "version",
  "count",
  "for_each",
  "depends_on",
  "tags",
];

export function TerraformBlueprintEditor({
  defaultValue,
  name = "blueprint",
  onChange,
}: {
  defaultValue: string;
  name?: string;
  onChange?: (value: string) => void;
}) {
  const { organizationId } = useParams<{ organizationId: string }>();
  const [value, setValue] = useState(defaultValue);
  const [diagnostics, setDiagnostics] = useState<TerraformDiagnostic[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [replacement, setReplacement] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);

  const suggestions = useMemo(
    () =>
      keywords
        .filter((keyword) => keyword.startsWith(search.trim()))
        .slice(0, 8),
    [search],
  );

  useEffect(() => onChange?.(value), [onChange, value]);

  const updateValue = (nextValue: string) => {
    setValue(nextValue);
    setDiagnostics([]);
    onChange?.(nextValue);
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    updateValue(event.target.value);
  };

  const handleScroll = () => {
    if (textareaRef.current && highlightRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      updateValue(`${value.slice(0, start)}  ${value.slice(end)}`);
      requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
    if (event.ctrlKey && event.code === "Space") {
      event.preventDefault();
      setShowSuggestions(true);
    }
  };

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
      if (result.formatted !== undefined) updateValue(result.formatted);
      setDiagnostics(result.diagnostics);
    } catch {
      toast.error("Não foi possível analisar o modelo Terraform.");
    } finally {
      setIsBusy(false);
    }
  };
  const validate = () => runDiagnostics("validate");
  const format = () => runDiagnostics("format");

  const replaceAll = () => {
    if (!search) return;
    updateValue(value.split(search).join(replacement));
  };

  const chooseSuggestion = (suggestion: string) => {
    const target = textareaRef.current;
    if (!target) return;
    const start = target.selectionStart;
    const before = value.slice(0, start);
    const match = before.match(/[A-Za-z_][\w-]*$/);
    const prefixLength = match?.[0].length ?? 0;
    updateValue(
      `${value.slice(0, start - prefixLength)}${suggestion}${value.slice(start)}`,
    );
    setShowSuggestions(false);
    requestAnimationFrame(() => {
      target.focus();
      target.selectionStart = target.selectionEnd =
        start - prefixLength + suggestion.length;
    });
  };

  return (
    <div className="space-y-2">
      <input name={name} type="hidden" value={value} />
      <div className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 bg-muted/40 p-1">
        <Button
          disabled={isBusy}
          onClick={format}
          size="sm"
          type="button"
          variant="ghost"
        >
          <WandSparkles className="size-3.5" /> Formatar
        </Button>
        <Button
          disabled={isBusy}
          onClick={validate}
          size="sm"
          type="button"
          variant="ghost"
        >
          <CheckCircle2 className="size-3.5" /> Validar
        </Button>
        <Button
          onClick={() => setSearchOpen((open) => !open)}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Search className="size-3.5" /> Buscar e substituir
          <ChevronDown className="size-3" />
        </Button>
        <span className="ml-auto flex items-center gap-1 px-2 text-xs text-muted-foreground">
          <Code2 className="size-3.5" /> HCL · Ctrl+Space autocomplete
        </span>
      </div>
      {searchOpen && (
        <div className="flex flex-wrap gap-2 border-x border-border bg-muted/20 p-2">
          <Input
            aria-label="Buscar no blueprint"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar"
            value={search}
          />
          <Input
            aria-label="Substituir no blueprint"
            onChange={(event) => setReplacement(event.target.value)}
            placeholder="Substituir por"
            value={replacement}
          />
          <Button
            onClick={replaceAll}
            size="sm"
            type="button"
            variant="outline"
          >
            Substituir tudo
          </Button>
        </div>
      )}
      <div className="relative min-h-64 overflow-hidden rounded-b-md border bg-background">
        <pre
          aria-hidden
          className="pointer-events-none absolute inset-0 m-0 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-xs leading-5"
          ref={highlightRef}
        >
          {highlightTerraform(value)}
          {"\n"}
        </pre>
        <textarea
          aria-label="Blueprint Terraform"
          className="relative min-h-64 w-full resize-y bg-transparent p-3 font-mono text-xs leading-5 text-transparent caret-foreground outline-none selection:bg-primary/25"
          onChange={handleChange}
          onFocus={() => setShowSuggestions(false)}
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          ref={textareaRef}
          spellCheck={false}
          value={value}
        />
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute left-3 top-3 z-10 rounded-md border bg-popover p-1 shadow-md">
            {suggestions.map((suggestion) => (
              <button
                className="block w-full rounded px-2 py-1 text-left font-mono text-xs hover:bg-muted"
                key={suggestion}
                onClick={() => chooseSuggestion(suggestion)}
                type="button"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
      {diagnostics.length > 0 && (
        <div className="space-y-1 rounded-md border p-2 text-xs">
          {diagnostics.map((diagnostic, index) => (
            <div
              className="flex items-start gap-2"
              key={`${diagnostic.code}-${index}`}
            >
              {diagnostic.severity === "error" ? (
                <XCircle className="mt-0.5 size-3.5 text-destructive" />
              ) : (
                <FileCode2 className="mt-0.5 size-3.5 text-amber-500" />
              )}
              <span>
                <strong>
                  {diagnostic.severity === "error" ? "Erro" : "Aviso"}
                </strong>{" "}
                linha {diagnostic.line}, coluna {diagnostic.column}:{" "}
                {diagnostic.message}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function highlightTerraform(source: string) {
  return source
    .split(/(\s+|#[^\n]*|"[^"]*"|\b\d+(?:\.\d+)?\b)/g)
    .map((part, index) => {
      if (part.startsWith("#")) {
        return (
          <span className="text-muted-foreground" key={index}>
            {part}
          </span>
        );
      }
      if (part.startsWith('"')) {
        return (
          <span className="text-emerald-500" key={index}>
            {part}
          </span>
        );
      }
      if (/^\d/.test(part)) {
        return (
          <span className="text-amber-500" key={index}>
            {part}
          </span>
        );
      }
      if (keywords.includes(part)) {
        return (
          <span className="font-semibold text-sky-500" key={index}>
            {part}
          </span>
        );
      }
      return <span key={index}>{part}</span>;
    });
}
