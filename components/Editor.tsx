"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef, useState } from "react";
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

// Cleans messy clipboard duplicates from PDF/slide text
function cleanTextSnippet(raw: string): string {
  let text = raw;
  // Clean double paste glitches
  text = text.replace(/NaCl\\text\{NaCl\}/g, "NaCl");
  text = text.replace(/2Mg\(s\)\+O2\(g\)→2MgO\(s\)2\\text/g, "2\\text");
  text = text.replace(/andandand/g, " and ");
  text = text.replace(/\|rightarrow/g, "\\rightarrow");
  text = text.replace(/Solid \(sss\)/g, "Solid (s)");
  return text;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc },
  ref
) {
  const isLoadedRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");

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
      const blocks = await editor.tryParseMarkdownToBlocks(cleanTextSnippet(md));
      editor.replaceBlocks(editor.document, blocks);
      const markdown = await editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), markdown);
    },
  }));

  // Non-destructive KaTeX Renderer that attaches outside ProseMirror text runs
  useEffect(() => {
    if (!containerRef.current) return;

    const renderEquations = () => {
      const editorEl = containerRef.current?.querySelector(".bn-editor");
      if (!editorEl) return;

      // Find all paragraph & block elements inside BlockNote
      const blocks = editorEl.querySelectorAll("[data-content-type]");
      blocks.forEach((block) => {
        const textContent = block.textContent || "";
        
        // Detect formulas like $...$ or $$...$$ or \text{...}
        const hasMath = /(\$[^$]+\$|\\\w+\{)/.test(textContent);
        
        const existingBadge = block.querySelector(".katex-preview-badge");

        if (hasMath) {
          // Extract the first math match to preview
          const match = textContent.match(/\$([^$]+)\$/) || textContent.match(/(\\[a-zA-Z]+(\{[^}]*\})+)/);
          const formula = match ? match[1] || match[0] : "";

          if (formula && formula.length > 2) {
            let badge = existingBadge as HTMLDivElement | null;
            if (!badge) {
              badge = document.createElement("div");
              badge.className = "katex-preview-badge inline-flex items-center gap-1 my-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 text-xs font-mono select-none cursor-default";
              badge.contentEditable = "false";
              block.appendChild(badge);
            }

            try {
              katex.render(formula.replace(/\\rightarrow/g, "\\rightarrow "), badge, {
                throwOnError: false,
                displayMode: false,
              });
            } catch {
              // Ignore invalid parse attempts
            }
          }
        } else if (existingBadge) {
          existingBadge.remove();
        }
      });
    };

    const interval = setInterval(renderEquations, 500);
    return () => clearInterval(interval);
  }, []);

  // Handle Paste
  useEffect(() => {
    if (!editor) return;
    const dom = editor.domElement;
    if (!dom) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const rawText = e.clipboardData?.getData("text/plain") || "";
      if (!rawText) return;

      if (rawText.length > 100 || rawText.includes("$") || rawText.includes("\\text")) {
        e.preventDefault();
        e.stopPropagation();

        const cleaned = cleanTextSnippet(rawText);
        try {
          const blocks = await editor.tryParseMarkdownToBlocks(cleaned);
          if (blocks && blocks.length > 0) {
            const currentBlock = editor.getTextCursorPosition().block;
            editor.insertBlocks(blocks, currentBlock, "after");
          }
        } catch {
          editor.insertBlocks(
            [{ type: "paragraph", content: cleaned }],
            editor.getTextCursorPosition().block,
            "after"
          );
        }
      }
    };

    dom.addEventListener("paste", handlePaste, true);
    return () => dom.removeEventListener("paste", handlePaste, true);
  }, [editor]);

  // Initial Content Sync
  useEffect(() => {
    if (isLoadedRef.current) return;
    isLoadedRef.current = true;

    const hasJson = initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]";
    if (!hasJson && initialMarkdown && initialMarkdown.trim() !== "") {
      (async () => {
        try {
          const blocks = await editor.tryParseMarkdownToBlocks(cleanTextSnippet(initialMarkdown));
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

  // Document change handler
  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      onChangeDoc(json, markdown);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[500px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 shadow-sm transition-colors duration-200"
    >
      <BlockNoteView editor={editor} theme={editorTheme} />
    </div>
  );
});

export default Editor;
