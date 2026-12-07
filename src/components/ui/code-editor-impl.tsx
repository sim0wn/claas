"use client";

import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language";
import { powerShell } from "@codemirror/legacy-modes/mode/powershell";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import {
  type Diagnostic,
  forceLinting,
  linter,
  lintKeymap,
} from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { hcl } from "codemirror-lang-hcl";
import { useEffect, useRef } from "react";

import type { CodeEditorProps } from "./code-editor";

const HCL_KEYWORDS = [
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
  "lifecycle",
  "provisioner",
  "dynamic",
  "file",
  "templatefile",
];

const highlightStyle = HighlightStyle.define([
  {
    class: "text-sky-500 font-semibold",
    tag: [tags.keyword, tags.definitionKeyword],
  },
  { class: "text-emerald-500", tag: [tags.string, tags.special(tags.string)] },
  { class: "text-amber-500", tag: [tags.number, tags.bool, tags.atom] },
  { class: "text-muted-foreground italic", tag: tags.comment },
  { class: "text-violet-500", tag: [tags.variableName, tags.propertyName] },
]);

const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", fontSize: "13px", height: "100%" },
  "&.cm-focused": { outline: "none" },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "color-mix(in oklab, var(--muted) 50%, transparent)",
  },
  ".cm-content": { caretColor: "var(--foreground)" },
  ".cm-cursor": { borderLeftColor: "var(--foreground)" },
  ".cm-gutters": {
    backgroundColor: "var(--muted)",
    borderRight: "1px solid var(--border)",
    color: "var(--muted-foreground)",
  },
  ".cm-panels": {
    backgroundColor: "var(--muted)",
    color: "var(--foreground)",
  },
  ".cm-scroller": { fontFamily: "var(--font-mono, ui-monospace, monospace)" },
  ".cm-tooltip": {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    color: "var(--popover-foreground)",
  },
});

export default function CodeEditorImpl({
  "aria-label": ariaLabel,
  diagnostics,
  language,
  onValueChange,
  readOnly,
  value,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChange = useRef(onValueChange);
  const diagnosticsRef = useRef(diagnostics);
  const languageCompartment = useRef(new Compartment());
  const editableCompartment = useRef(new Compartment());

  useEffect(() => {
    onChange.current = onValueChange;
    diagnosticsRef.current = diagnostics;
  });

  useEffect(() => {
    const instance = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          drawSelection(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          highlightSelectionMatches(),
          syntaxHighlighting(highlightStyle),
          linter((v) => toLint(v, diagnosticsRef.current), { delay: 0 }),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...completionKeymap,
            ...lintKeymap,
            indentWithTab,
          ]),
          theme,
          EditorView.contentAttributes.of(
            ariaLabel ? { "aria-label": ariaLabel } : {},
          ),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChange.current?.(update.state.doc.toString());
            }
          }),
          languageCompartment.current.of(languageExtension(language)),
          editableCompartment.current.of(EditorView.editable.of(!readOnly)),
        ],
      }),
    });
    view.current = instance;
    return () => {
      instance.destroy();
      view.current = null;
    };
    // O editor é criado uma vez; as props mudam por transações abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const instance = view.current;
    if (!instance) return;
    const current = instance.state.doc.toString();
    if (current !== value) {
      instance.dispatch({
        changes: { from: 0, insert: value, to: current.length },
      });
    }
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({
      effects: languageCompartment.current.reconfigure(
        languageExtension(language),
      ),
    });
  }, [language]);

  useEffect(() => {
    view.current?.dispatch({
      effects: editableCompartment.current.reconfigure(
        EditorView.editable.of(!readOnly),
      ),
    });
  }, [readOnly]);

  useEffect(() => {
    const instance = view.current;
    if (!instance) return;
    // Força o linter a reexecutar com os novos diagnósticos.
    forceLinting(instance);
  }, [diagnostics]);

  return <div className="h-full" ref={host} />;
}

function languageExtension(language: CodeEditorProps["language"]): Extension {
  if (language === "hcl") {
    return [
      hcl(),
      autocompletion({
        override: [
          (context) => {
            const word = context.matchBefore(/[\w-]*/);
            if (!word || (word.from === word.to && !context.explicit)) {
              return null;
            }
            return {
              from: word.from,
              options: HCL_KEYWORDS.map((label) => ({
                label,
                type: "keyword",
              })),
            };
          },
        ],
      }),
    ];
  }
  return StreamLanguage.define(language === "shell" ? shell : powerShell);
}

function toLint(
  view: EditorView,
  diagnostics: CodeEditorProps["diagnostics"],
): Diagnostic[] {
  const doc = view.state.doc;
  return (diagnostics ?? []).flatMap((item) => {
    if (item.line < 1 || item.line > doc.lines) return [];
    const line = doc.line(item.line);
    const from = Math.min(line.from + Math.max(item.column - 1, 0), line.to);
    return [
      {
        from,
        message: item.message,
        severity: item.severity,
        to: line.to > from ? line.to : Math.min(from + 1, doc.length),
      },
    ];
  });
}
