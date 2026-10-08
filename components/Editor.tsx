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

function sanitizeMathExpression(raw: string): string {
  let s = raw.trim();
  s = s.replace(/\)\}/g, ")");
  s = s.replace(/^\}+/, "");
  s = s.replace(/\}+$/, "");
  s = s.replace(/\|text/g, "\\text");
  s = s.replace(/\|rightarrow/g, "\\rightarrow");
  s = s.replace(/\|cdot/g, "\\cdot");
  s = s.replace(/\|times/g, "\\times");
  s = s.replace(/→|->/g, "\\rightarrow ");
  s = s.replace(/⇌/g, "\\rightleftharpoons ");
  s = s.replace(/·/g, "\\cdot ");
  s = s.replace(/×\\times×|x\\timesx|×/g, "\\times ");
  s = s.replace(/\}([0-9]+)/g, "}_$1");
  s = s.replace(/\s*\*\s*([0-9]+)/g, "_$1");
  s = s.replace(/\s*\*\s*/g, " \\cdot ");
  s = s.replace(/\([a-zA-Z]+\\text\{[a-zA-Z]+\}[a-zA-Z]+\)/g, (match) => {
    const unitMatch = match.match(/\\text\{([a-zA-Z]+)\}/);
    return unitMatch ? "(" + unitMatch[1] + ")" : match;
  });
  return s;
}

function safeKatexRender(tex: string, displayMode: boolean): string {
  const clean = sanitizeMathExpression(tex);
  try {
    return katex.renderToString(clean, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      macros: { "\\text": "\\mathrm" },
    });
  } catch {
    return "<code>" + tex + "</code>";
  }
}

function preProcessMarkdown(raw: string): string {
  let s = raw;
  s = s.replace(/\\(?=[\r\n]|$)/g, "");
  s = s.replace(/\(([a-zA-Z])\1\1\)/g, "($1)");
  s = s.replace(/\(lvl_vlv\)/g, "(I_v)");
  s = s.replace(/\([a-zA-Z0-9]+\\text\{[a-zA-Z0-9]+\}\^?([0-9]*)[a-zA-Z0-9]*\)/g, "(\\text{$1})");
  return s;
}

function compileFullDocument(content: string): string {
  if (!content) return '<p class="text-stone-400 italic">No content to preview.</p>';
  const processed = preProcessMarkdown(content);
  const lines = processed.split(/\r?\n/);
  const output: string[] = [];

  for (let line of lines) {
    let l = line.trim();
    if (!l) {
      output.push('<div class="h-2"></div>');
      continue;
    }
    if (l.startsWith("### ")) {
      output.push('<h3 class="text-lg font-bold mt-4 mb-2">' + l.slice(4) + '</h3>');
      continue;
    }
    if (l.startsWith("## ")) {
      output.push('<h2 class="text-xl font-bold mt-6 mb-3 pb-1 border-b border-[var(--border-color)]">' + l.slice(3) + '</h2>');
      continue;
    }
    if (l.startsWith("# ")) {
      output.push('<h1 class="text-2xl font-extrabold mt-8 mb-4">' + l.slice(2) + '</h1>');
      continue;
    }

    let prefix = "";
    if (/^\d+\.\s/.test(l)) {
      const match = l.match(/^(\d+\.\s+)(.*)/);
      if (match) {
        prefix = '<span class="font-semibold text-amber-500 mr-2">' + match[1] + '</span>';
        l = match[2];
      }
    } else if (/^[-*]\s/.test(l)) {
      prefix = '<span class="text-amber-500 mr-2">•</span>';
      l = l.replace(/^[-*]\s+/, "");
    }

    if (l.startsWith("$$") && l.endsWith("$$")) {
      const eq = l.slice(2, -2);
      output.push('<div class="my-3 p-3 overflow-x-auto text-center rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--border-color)]">' + safeKatexRender(eq, true) + '</div>');
      continue;
    }

    l = l.replace(/\$\$([\s\S]+?)\$\$/g, (_, eq) => safeKatexRender(eq, true));
    l = l.replace(/\$([^$\n]+?)\$/g, (_, eq) => safeKatexRender(eq, false));
    l = l.replace(/(\\text\{[^}]+\}[^\n<]+?(?:\\rightarrow|\\cdot|=|\\times|→)[^\n<]+)/g, (match) => {
      if (match.includes('<span class="katex"')) return match;
      return safeKatexRender(match, false);
    });
    l = l.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    l = l.replace(/\*(.*?)\*/g, '<em>$1</em>');

    output.push('<p class="my-1 leading-relaxed">' + prefix + l + '</p>');
  }
  return output.join("\n");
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
    return compileFullDocument(markdownContent);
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