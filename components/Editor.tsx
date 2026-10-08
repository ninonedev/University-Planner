"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef, useState } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import renderMathInElement from "katex/contrib/auto-render";
import { useCreateBlockNote } from "@blocknote/react";

export type EditorHandle = {
  loadMarkdown: (md: string) => Promise<void>;
};

export type EditorProps = {
  initialContentJson?: string;
  initialMarkdown?: string;
  onChangeDoc: (json: string, markdown: string) => void;
};

// Comprehensive normalizer for OCR/AI hallucinated chemistry syntax
function normalizeChemistryMarkdown(raw: string): string {
  let text = raw;

  // 1. Strip stray trailing slashes from line endings
  text = text.replace(/\\(?=[\r\n]|$)/g, "");

  // 2. Fix pipe characters hallucinated instead of backslashes
  text = text.replace(/\|text\{/g, "\\text{");
  text = text.replace(/\|rightarrow/g, "\\rightarrow");
  text = text.replace(/\|cdot/g, "\\cdot");
  text = text.replace(/\|times/g, "\\times");

  // 3. Fix OCR double-paste garbage
  text = text.replace(/NaCl\\text\{NaCl\}/g, "NaCl");
  text = text.replace(/2Mg\(s\)\+O2\(g\)→2MgO\(s\)2\\text/g, "2\\text");
  text = text.replace(/andandand/g, " and ");
  text = text.replace(/Solid \(sss\)/g, "Solid (s)");
  text = text.replace(/\^2\{\}/g, "^2");
  text = text.replace(/\{\}/g, "");

  // 4. Wrap naked parenthesized reactions missing delimiters: e.g. (2Na + Cl * 2 → 2NaCl)
  text = text.replace(/\(([0-9A-Za-z\\_{}()\s+*=-]+(?:→|->|\\rightarrow)[0-9A-Za-z\\_{}()\s+*=-]+)\)/g, (match, inner) => {
    if (inner.includes("$")) return match;
    let eq = inner.trim()
      .replace(/→|->/g, "\\rightarrow ")
      .replace(/\s*\*\s*([0-9]+)/g, "_$1")
      .replace(/\s*\*\s*/g, " \\cdot ");
    return "($" + eq + "$)";
  });

  // 5. Wrap naked un-delimited chemical arrows in text: e.g. 2\text{O}(s) \rightarrow ...
  text = text.replace(/(^|\s)([0-9A-Za-z\\_{}()]+(?:\\rightarrow|→)[0-9A-Za-z\\_{}()\s+*=-]+)/g, (match, space, eq) => {
    if (eq.includes("$")) return match;
    let cleaned = eq.trim().replace(/→/g, "\\rightarrow ");
    return space + "$" + cleaned + "$";
  });

  return text;
}

// Basic markdown formatting without destroying math tags
function formatBasicMarkdown(md: string): string {
  let html = md;

  // Escape HTML entities safely
  html = html.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Headers
  html = html.replace(/^### (.*$)/gim, "<h3 class=\"text-lg font-bold mt-4 mb-2\">$1</h3>");
  html = html.replace(/^## (.*$)/gim, "<h2 class=\"text-xl font-bold mt-6 mb-3 pb-1 border-b border-[var(--border-color)]\">$1</h2>");
  html = html.replace(/^# (.*$)/gim, "<h1 class=\"text-2xl font-extrabold mt-8 mb-4\">$1</h1>");

  // Bold & Italic
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");

  // Lists & Breaks
  html = html.replace(/^\s*[-*]\s+(.*$)/gim, "<li class=\"ml-4 list-disc\">$1</li>");
  html = html.replace(/^\s*(\d+)\.\s+(.*$)/gim, "<li class=\"ml-4 list-decimal\">$1</li>");
  html = html.replace(/\n\n/g, "<div class=\"h-3\"></div>");
  html = html.replace(/\n/g, "<br/>");

  return html;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc },
  ref
) {
  const isLoadedRef = useRef(false);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  const [mode, setMode] = useState<"edit" | "preview">("preview");
  const [currentMarkdown, setCurrentMarkdown] = useState(initialMarkdown || "");

  // Auto theme sync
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
      setCurrentMarkdown(md);
      const blocks = await editor.tryParseMarkdownToBlocks(md);
      editor.replaceBlocks(editor.document, blocks);
      const markdown = await editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), markdown);
    },
  }));

  // Initial Content Load
  useEffect(() => {
    if (isLoadedRef.current) return;
    isLoadedRef.current = true;

    if (initialMarkdown && initialMarkdown.trim() !== "") {
      setCurrentMarkdown(initialMarkdown);
      (async () => {
        try {
          const blocks = await editor.tryParseMarkdownToBlocks(initialMarkdown);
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
  }, [editor, initialMarkdown, onChangeDoc]);

  // Sync edits back to parent
  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      setCurrentMarkdown(markdown);
      onChangeDoc(json, markdown);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  // Use KaTeX official auto-render engine to render math in preview
  useEffect(() => {
    if (mode === "preview" && previewContainerRef.current) {
      try {
        renderMathInElement(previewContainerRef.current, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false },
            { left: "\\[", right: "\\]", display: true },
          ],
          throwOnError: false,
          strict: false,
          trust: true,
          macros: {
            "\\text": "\\mathrm",
          },
        });
      } catch (err) {
        console.error("KaTeX Auto-render failed:", err);
      }
    }
  }, [mode, currentMarkdown]);

  const sanitizedHtml = formatBasicMarkdown(normalizeChemistryMarkdown(currentMarkdown));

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
          {mode === "preview" ? "Viewing rendered formulas (KaTeX auto-render)" : "Editing markdown blocks"}
        </span>
      </div>

      <div className="w-full min-h-[500px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-6 shadow-sm transition-colors duration-200">
        {mode === "edit" ? (
          <BlockNoteView editor={editor} theme={editorTheme} />
        ) : (
          <div
            ref={previewContainerRef}
            className="prose dark:prose-invert max-w-none leading-relaxed text-[var(--text-main)] select-text"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />
        )}
      </div>
    </div>
  );
});

export default Editor;
