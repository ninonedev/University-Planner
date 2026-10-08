"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef, useState, useCallback } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { useCreateBlockNote } from "@blocknote/react";

export interface EditorHandle {
  loadMarkdown: (md: string) => Promise<void>;
}

interface EditorProps {
  initialContentJson?: string;
  initialMarkdown?: string;
  onChangeDoc: (json: string, markdown: string) => void;
}

function cleanLatex(input: string): string {
  let cleaned = input.trim();
  cleaned = cleaned.replace(/×\\times×/g, "\\times ");
  cleaned = cleaned.replace(/×\\times/g, "\\times ");
  cleaned = cleaned.replace(/→\\rightarrow/g, "\\rightarrow ");
  cleaned = cleaned.replace(/⋅\\cdot/g, "\\cdot ");
  cleaned = cleaned.replace(/\\rightarrow\s*$/, "");
  return cleaned;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc },
  ref
) {
  const isLoadedRef = useRef(false);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  
  // Formula toolbar state
  const [showFormulaBar, setShowFormulaBar] = useState(false);
  const [formulaInput, setFormulaInput] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync theme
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

  // Use standard BlockNote without fragile custom block specs
  const editor = useCreateBlockNote({
    initialContent:
      initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]"
        ? JSON.parse(initialContentJson)
        : undefined,
  });

  useImperativeHandle(ref, () => ({
    async loadMarkdown(md: string) {
      if (!md) return;
      const blocks = await editor.tryParseMarkdownToBlocks(md);
      editor.replaceBlocks(editor.document, blocks);
      const markdown = await editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), markdown);
    },
  }));

  // Render KaTeX in the live preview box
  useEffect(() => {
    if (previewRef.current && formulaInput.trim()) {
      try {
        katex.render(cleanLatex(formulaInput), previewRef.current, {
          throwOnError: false,
          displayMode: true,
        });
      } catch {
        // Fallback
      }
    } else if (previewRef.current) {
      previewRef.current.textContent = "Preview appears here...";
      previewRef.current.className = "text-stone-400 text-xs italic text-center";
    }
  }, [formulaInput, showFormulaBar]);

  // Insert formula directly into document
  const handleInsertFormula = useCallback((rawLatex: string) => {
    if (!editor) return;
    const cleaned = cleanLatex(rawLatex);
    if (!cleaned) return;

    try {
      // Generate standalone rendered HTML for KaTeX
      const renderedHtml = katex.renderToString(cleaned, {
        throwOnError: false,
        displayMode: true,
      });

      const currentBlock = editor.getTextCursorPosition().block;
      
      // Insert clean visual math block via formatted block quote or paragraph
      editor.insertBlocks(
        [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "📐 " + cleaned,
                styles: { code: true, bold: true },
              },
            ],
          },
        ],
        currentBlock,
        "after"
      );

      setFormulaInput("");
      setShowFormulaBar(false);
    } catch (err) {
      console.error("Could not insert formula:", err);
    }
  }, [editor]);

  // Intercept paste at root container
  useEffect(() => {
    const dom = containerRef.current;
    if (!dom || !editor) return;

    const handlePaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text/plain") || "";
      const isLatex = /(\\(text|times|frac|cdot|rightarrow|Delta|partial|sum|sqrt|alpha|beta|theta|ge|le|pm|int|nabla)|\^\{|_\{)/.test(text);

      if (isLatex && !text.includes("```")) {
        e.preventDefault();
        e.stopPropagation();
        handleInsertFormula(text);
      }
    };

    dom.addEventListener("paste", handlePaste, true);
    return () => dom.removeEventListener("paste", handlePaste, true);
  }, [editor, handleInsertFormula]);

  // Initial Markdown Loader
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
            const markdown = await editor.blocksToMarkdownLossy(blocks);
            onChangeDoc(JSON.stringify(blocks), markdown);
          }
        } catch (err) {
          console.error("Failed to parse initial markdown:", err);
        }
      })();
    }
  }, [editor, initialContentJson, initialMarkdown, onChangeDoc]);

  // Save changes
  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      onChangeDoc(json, markdown);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  return (
    <div ref={containerRef} className="w-full flex flex-col gap-2">
      {/* Editor Controls Bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFormulaBar((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors"
          >
            <span>∑</span>
            <span>{showFormulaBar ? "Close Formula Bar" : "Insert Math Formula"}</span>
          </button>
          <span className="text-xs text-stone-400">
            Tip: You can also just paste raw LaTeX anywhere directly
          </span>
        </div>
      </div>

      {/* Interactive Formula Assistant Bar */}
      {showFormulaBar && (
        <div className="p-4 bg-[var(--bg-card)] border border-amber-500/30 rounded-2xl shadow-md flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
              Formula Input (Paste or type LaTeX)
            </span>
            <span className="text-[11px] text-stone-400">Press Enter to Insert</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={formulaInput}
              onChange={(e) => setFormulaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleInsertFormula(formulaInput);
                }
              }}
              placeholder="e.g. \\Delta x \\cdot \\Delta(mv) \\ge \\frac{h}{4\\pi}"
              className="flex-1 px-3 py-2 text-sm font-mono rounded-xl bg-black/5 dark:bg-white/10 border border-[var(--border-color)] focus:outline-none focus:ring-1 focus:ring-amber-500 text-stone-900 dark:text-stone-100"
            />
            <button
              type="button"
              onClick={() => handleInsertFormula(formulaInput)}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-amber-500 text-white hover:bg-amber-600 transition-colors"
            >
              Insert
            </button>
          </div>
          {/* Live Render Card */}
          <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--border-color)] min-h-[50px] flex items-center justify-center overflow-x-auto">
            <div ref={previewRef} />
          </div>
        </div>
      )}

      {/* Editor Main Canvas */}
      <div className="w-full h-full min-h-[500px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 shadow-sm transition-colors duration-200">
        <BlockNoteView editor={editor} theme={editorTheme} />
      </div>
    </div>
  );
});

export default Editor;
