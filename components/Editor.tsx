"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef, useState, useMemo } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { useCreateBlockNote } from "@blocknote/react";

export type EditorHandle = {
  loadMarkdown: (md: string) => Promise<void>;
};

export type EditorProps = {
  initialContentJson?: string;
  initialMarkdown?: string;
  onChangeDoc: (json: string, markdown: string) => void;
};

// Normalize corrupted chemistry and physics LaTeX tokens from slide copy-pastes
function sanitizeLatexMarkdown(raw: string): string {
  let text = raw;

  // 1. Fix pipe OCR misreads inside formulas
  text = text.replace(/\|text\{/g, "\\text{");
  text = text.replace(/\|rightarrow/g, "\\rightarrow");
  text = text.replace(/\|cdot/g, "\\cdot");
  text = text.replace(/\|times/g, "\\times");

  // 2. Fix empty braces and duplicate exponent braces (e.g. ert{}psiert{}^2{})
  text = text.replace(/\^2\{\}/g, "^2");
  text = text.replace(/\^3\{\}/g, "^3");
  text = text.replace(/\{\}/g, "");

  // 3. Normalize raw unicode arrows inside math expressions
  text = text.replace(/(\$\$?[^$]+?)(→|—>|->)([^$]+?\$\$?)/g, "$1\\rightarrow $3");

  // 4. Scrub repetitive copy-paste glitch patterns
  text = text.replace(/NaCl\\text\{NaCl\}/g, "NaCl");
  text = text.replace(/2Mg\(s\)\+O2\(g\)→2MgO\(s\)2\\text/g, "2\\text");
  text = text.replace(/andandand/g, " and ");
  text = text.replace(/Solid \(sss\)/g, "Solid (s)");

  return text;
}

function renderMathSnippet(math: string, displayMode: boolean): string {
  let clean = math.trim();
  // Ensure common chemical arrow replacements inside math strings
  clean = clean.replace(/→/g, "\\rightarrow ");
  clean = clean.replace(/⇌/g, "\\rightleftharpoons ");
  clean = clean.replace(/↔/g, "\\leftrightarrow ");

  try {
    return katex.renderToString(clean, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      macros: {
        "\\text": "\\mathrm",
      },
    });
  } catch (err) {
    return `<code>${displayMode ? "$$" : "$"}${math}${displayMode ? "$$" : "$"}</code>`;
  }
}

function renderMarkdownWithMath(md: string): string {
  const sanitized = sanitizeLatexMarkdown(md);

  // 1. Process display equations: $$ ... $$ across multiple lines
  let processed = sanitized.replace(/\$\$([\s\S]+?)\$\$/g, (_, eq) => {
    const rendered = renderMathSnippet(eq, true);
    return `<div class="my-4 p-3 overflow-x-auto text-center rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--border-color)]">${rendered}</div>`;
  });

  // 2. Process inline math: $ ... $ (including when enclosed inside brackets/parentheses)
  processed = processed.replace(/(^|[^\\])\$([^$\n]+?)\$/g, (match, prefix, eq) => {
    // Avoid false positives like standalone dollar amounts ($50)
    if (/^\s*\d+(\.\d+)?\s*$/.test(eq)) {
      return match;
    }
    const rendered = renderMathSnippet(eq, false);
    return `${prefix}${rendered}`;
  });

  // 3. Process headings
  processed = processed.replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold mt-4 mb-2">$1</h3>');
  processed = processed.replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-6 mb-3 pb-1 border-b border-[var(--border-color)]">$1</h2>');
  processed = processed.replace(/^# (.*$)/gim, '<h1 class="text-2xl font-extrabold mt-8 mb-4">$1</h1>');

  // 4. Formatting tags
  processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  processed = processed.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // 5. Lists & spacing
  processed = processed.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="ml-4 list-disc">$1</li>');
  processed = processed.replace(/^\s*(\d+)\.\s+(.*$)/gim, '<li class="ml-4 list-decimal">$1</li>');
  processed = processed.replace(/\n\n/g, '<div class="h-3"></div>');
  processed = processed.replace(/\n/g, '<br/>');

  return processed;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc },
  ref
) {
  const isLoadedRef = useRef(false);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  const [mode, setMode] = useState<"edit" | "preview">("preview");
  const [currentMarkdown, setCurrentMarkdown] = useState(initialMarkdown || "");

  useEffect(() => {
    const updateTheme = () => {
      const activeTheme = document.documentElement.getAttribute("data-theme");
      setEditorTheme(activeTheme === "creme" || activeTheme === "white" ? "light" : "dark");
    };
    updateTheme();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes" && mutation.attributeName === "data-theme") {
          updateTheme();
        }
      }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const editor = useCreateBlockNote({
    initialContent:
      initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]"
        ? JSON.parse(initialContentJson)
        : undefined,
  });

  useImperativeHandle(ref, () => ({
    async loadMarkdown(md: string) {
      if (!md) return;
      const clean = sanitizeLatexMarkdown(md);
      setCurrentMarkdown(clean);
      const blocks = await editor.tryParseMarkdownToBlocks(clean);
      editor.replaceBlocks(editor.document, blocks);
      const markdown = await editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), markdown);
    },
  }));

  useEffect(() => {
    if (isLoadedRef.current) return;
    isLoadedRef.current = true;

    const hasJson = initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]";
    if (!hasJson && initialMarkdown && initialMarkdown.trim() !== "") {
      (async () => {
        try {
          const clean = sanitizeLatexMarkdown(initialMarkdown);
          setCurrentMarkdown(clean);
          const blocks = await editor.tryParseMarkdownToBlocks(clean);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.document, blocks);
            const markdown = await editor.blocksToMarkdownLossy(blocks);
            onChangeDoc(JSON.stringify(blocks), markdown);
          }
        } catch (err) {
          console.error("Markdown parse error:", err);
        }
      })();
    }
  }, [editor, initialContentJson, initialMarkdown, onChangeDoc]);

  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      setCurrentMarkdown(markdown);
      onChangeDoc(json, markdown);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  const renderedPreviewHtml = useMemo(() => {
    return renderMarkdownWithMath(currentMarkdown);
  }, [currentMarkdown]);

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xs">
        <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={
              "px-3 py-1 rounded-md text-xs font-semibold transition-all " +
              (mode === "edit"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200")
            }
          >
            ✏️ Edit Notes
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={
              "px-3 py-1 rounded-md text-xs font-semibold transition-all " +
              (mode === "preview"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-stone-500 hover:text-stone-800 dark:hover:text-stone-200")
            }
          >
            📐 Render Formulas
          </button>
        </div>
        <span className="text-xs text-stone-400">
          {mode === "preview" ? "Viewing rendered formulas (KaTeX)" : "Editing markdown blocks"}
        </span>
      </div>

      <div className="w-full min-h-[500px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 shadow-sm transition-colors duration-200">
        {mode === "edit" ? (
          <BlockNoteView editor={editor} theme={editorTheme} />
        ) : (
          <div
            className="prose dark:prose-invert max-w-none leading-relaxed text-[var(--text-main)] select-text"
            dangerouslySetInnerHTML={{ __html: renderedPreviewHtml }}
          />
        )}
      </div>
    </div>
  );
});

export default Editor;
