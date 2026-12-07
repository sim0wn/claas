"use client";

import { FileTerminal, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import {
  Button,
  CodeEditor,
  FieldDescription,
  FieldError,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import {
  defaultFileFor,
  LAB_FILE_KIND_LABELS,
  LAB_FILE_KINDS,
  LAB_FILE_LIMITS,
  type LabFileInput,
  type LabFileKind,
  renameForKind,
  validateLabFiles,
} from "@/lib/lab/files";

const KIND_ITEMS = LAB_FILE_KINDS.map((kind) => ({
  label: LAB_FILE_KIND_LABELS[kind],
  value: kind,
}));

type Row = LabFileInput & { key: number };

/** Edita os arquivos de inicialização do laboratório e os envia no campo `files` (JSON). */
export function LabFilesEditor({
  defaultFiles,
  name = "files",
}: {
  defaultFiles: LabFileInput[];
  name?: string;
}) {
  const [nextKey, setNextKey] = useState(defaultFiles.length);
  const [rows, setRows] = useState<Row[]>(() =>
    defaultFiles.map((file, key) => ({ ...file, key })),
  );

  const errors = useMemo(() => validateLabFiles(rows), [rows]);
  const update = (key: number, patch: Partial<LabFileInput>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  const add = (kind: LabFileKind) => {
    setRows((current) => [
      ...current,
      {
        ...defaultFileFor(
          kind,
          current.map((row) => row.name),
        ),
        key: nextKey,
      },
    ]);
    setNextKey(nextKey + 1);
  };

  const serialized = JSON.stringify(
    rows.map(({ content, kind, name }) => ({ content, kind, name })),
  );

  return (
    <div className="space-y-3">
      <input name={name} type="hidden" value={serialized} />
      {rows.length === 0 && (
        <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
          Nenhum arquivo de inicialização.
        </p>
      )}
      {rows.map((row, index) => {
        const message = errors.byIndex.get(index);
        return (
          <div className="space-y-2 rounded-md border p-2" key={row.key}>
            <div className="flex items-center gap-2">
              <FileTerminal className="size-4 shrink-0 text-muted-foreground" />
              <Input
                aria-invalid={Boolean(message)}
                aria-label="Nome do arquivo"
                className="font-mono text-xs"
                maxLength={LAB_FILE_LIMITS.nameLength}
                onChange={(event) =>
                  update(row.key, { name: event.target.value })
                }
                placeholder="setup.sh"
                value={row.name}
              />
              <Select
                items={KIND_ITEMS}
                onValueChange={(value) => {
                  const kind = value as LabFileKind;
                  update(row.key, {
                    kind,
                    name: renameForKind(row.name, kind),
                  });
                }}
                value={row.kind}
              >
                <SelectTrigger className="w-36 shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KIND_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                aria-label={`Remover ${row.name || "arquivo"}`}
                onClick={() =>
                  setRows((current) =>
                    current.filter((item) => item.key !== row.key),
                  )
                }
                size="icon"
                type="button"
                variant="ghost"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            {message && <FieldError>{message}</FieldError>}
            <CodeEditor
              aria-label={`Conteúdo de ${row.name || "arquivo"}`}
              className="h-40"
              language={row.kind === "bash" ? "shell" : "powershell"}
              onValueChange={(content) => update(row.key, { content })}
              value={row.content}
            />
          </div>
        );
      })}
      {errors.list.map((message) => (
        <FieldError key={message}>{message}</FieldError>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {LAB_FILE_KINDS.map((kind) => (
          <Button
            disabled={rows.length >= LAB_FILE_LIMITS.files}
            key={kind}
            onClick={() => add(kind)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Plus className="size-3.5" /> {LAB_FILE_KIND_LABELS[kind]}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground">
          {rows.length}/{LAB_FILE_LIMITS.files}
        </span>
      </div>
      <FieldDescription>
        Os arquivos ficam na raiz do workspace Terraform. Referencie-os com{" "}
        <code>{'file("${path.module}/setup.sh")'}</code>.
      </FieldDescription>
    </div>
  );
}
