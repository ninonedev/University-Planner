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

function formatMathString(raw: string): string {
  let s = raw;
  s = s.replace(/\|text/g, "\\text");
  s = s.replace(/\|rightarrow/g, "\\rightarrow");
  s = s.replace(/\|cdot/g, "\\cdot");
  s = s.replace(/\|times/g, "\\times");
  s = s.replace(/→|->/g, "\\rightarrow ");
  s = s.replace(/⇌/g, "\\rightleftharpoons ");
  s = s.replace(/\}([0-9]+)/g, "}_$1");
  s = s.replace(/\s*\*\s*([0-9]+)/g, "_$1");
  s = s.replace(/\s*\*\s*/g, " \\cdot ");
  return s;
}

function renderKaTeX(tex: string, displayMode: boolean): string {
  const clean = formatMathString(tex);
  try {
    return katex.renderToString(clean, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      macros: { "\\text": "\\mathrm" }
    });
  } catch {
    return "<code>" + tex + "</code>";
  }
}

function renderFullContent(content: string): string {
  if (!content) return "<p class=\"text-stone-400 italic\">No content to preview.</p>";

  let text = content;

  // 1. Convert Display Math: $$ ... $$
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, eq) => {
    return "<div class=\"my-3 p-3 overflow-x-auto text-center rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--border-color)]\">" + renderKaTeX(eq.trim(), true) + "</div>";
  });

  // 2. Convert Inline Math: $ ... $
  text = text.replace(/\$([^$\n]+?)\$/g, (_, eq) => {
    return renderKaTeX(eq.trim(), false);
  });

  // 3. Convert parenthesized reactions without dollars: (2Na + Cl2 -> 2NaCl)
  text = text.replace(/\(([0-9A-Za-z\\_{}()\s+*=-]+(?:\\rightarrow|→|->)[0-9A-Za-z\\_{}()\s+*=-]+)\)/g, (match, inner) => {
    if (inner.includes("<span class=\"katex\"")) return match;
    return "(" + renderKaTeX(inner.trim(), false) + ")";
  });

  // 4. Markdown headers & styling
  text = text.replace(/^### (.*$)/gim, "<h3 class=\"text-lg font-bold mt-4 mb-2\">$1</h3>");
  text = text.replace(/^## (.*$)/gim, "<h2 class=\"text-xl font-bold mt-6 mb-3 pb-1 border-b border-[var(--border-color)]\">$1</h2>");
  text = text.replace(/^# (.*$)/gim, "<h1 class=\"text-2xl font-extrabold mt-8 mb-4\">$1</h1>");
  text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");
  text = text.replace(/^\s*[-*]\s+(.*$)/gim, "<li class=\"ml-4 list-disc\">$1</li>");
  text = text.replace(/^\s*(\d+)\.\s+(.*$)/gim, "<li class=\"ml-4 list-decimal\">$1</li>");
  text = text.replace(/\n\n/g, "<div class=\"h-3\"></div>");
  text = text.replace(/\n/g, "<br/>");

  return text;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc },
  ref
) {
  const isLoadedRef = useRef(false);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  const [mode, setMode] = useState<"edit" | "preview">("preview");
  const [markdownContent, setMarkdownContent] = useState<string>(initialMarkdown || "");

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

  // Sync state between BlockNote and Preview synchronously
  useEffect(() => {
    if (editor) {
      try {
        const md = editor.blocksToMarkdownLossy(editor.document);
        if (md && md.trim() !== "") {
          setMarkdownContent(md);
        } else if (initialMarkdown) {
          setMarkdownContent(initialMarkdown);
        }
      } catch {
        if (initialMarkdown) setMarkdownContent(initialMarkdown);
      }
    }
  }, [editor, initialMarkdown]);

  useImperativeHandle(ref, () => ({
    async loadMarkdown(md: string) {
      if (!md) return;
      setMarkdownContent(md);
      const blocks = await editor.tryParseMarkdownToBlocks(md);
      editor.replaceBlocks(editor.document, blocks);
      const lossy = editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), lossy);
    },
  }));

  // Initial Content Load
  useEffect(() => {
    if (isLoadedRef.current) return;
    isLoadedRef.current = true;

    const hasJson = initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]";
    if (!hasJson && initialMarkdown && initialMarkdown.trim() !== "") {
      (async () => {
        try {
          const blocks = await editor.tryParseMarkdownToBlocks(initialMarkdown);
          if (blocks && blocks.length > 0) {
            editor.replaceBlocks(editor.document, blocks);
            const lossy = editor.blocksToMarkdownLossy(blocks);
            setMarkdownContent(lossy);
            onChangeDoc(JSON.stringify(blocks), lossy);
          }
        } catch (err) {
          console.error("Markdown load error:", err);
        }
      })();
    }
  }, [editor, initialContentJson, initialMarkdown, onChangeDoc]);

  // Keep state updated whenever blocks change
  useEffect(() => {
    const emitChanges = () => {
      try {
        const md = editor.blocksToMarkdownLossy(editor.document);
        const json = JSON.stringify(editor.document);
        setMarkdownContent(md);
        onChangeDoc(json, md);
      } catch (err) {
        console.error("Change sync error:", err);
      }
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  const handleToggleMode = (newMode: "edit" | "preview") => {
    if (newMode === "preview") {
      try {
        const md = editor.blocksToMarkdownLossy(editor.document);
        setMarkdownContent(md);
      } catch (err) {
        console.error("Toggle error:", err);
      }
    }
    setMode(newMode);
  };

  const renderedHtml = useMemo(() => {
    return renderFullContent(markdownContent);
  }, [markdownContent]);

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xs">
        <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => handleToggleMode("edit")}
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
            onClick={() => handleToggleMode("preview")}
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
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        )}
      </div>
    </div>
  );
});

export default Editor;
