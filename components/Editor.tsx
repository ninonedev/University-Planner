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

function cleanLatexSnippet(text: string): string {
  let cleaned = text.trim();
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

  // Standard editor instance with default schema - 100% stable across all versions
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

  // Render KaTeX for any math/latex code blocks or inline formulas inside the editor
  const renderAllMath = useCallback(() => {
    if (!containerRef.current) return;
    const codeElements = containerRef.current.querySelectorAll("pre code, [data-content-type='codeBlock']");
    codeElements.forEach((el) => {
      const text = el.textContent || "";
      const isLatex = /(\\(text|times|frac|cdot|rightarrow|Delta|partial|sum|sqrt|alpha|beta|theta|ge|le|pm|int|nabla)|\^\{|_\{)/.test(text);
      if (isLatex && !el.getAttribute("data-katex-rendered")) {
        try {
          const wrapper = document.createElement("div");
          wrapper.className = "katex-rendered-block my-2 p-3 bg-black/5 dark:bg-white/5 rounded-lg overflow-x-auto text-center";
          katex.render(cleanLatexSnippet(text), wrapper, {
            throwOnError: false,
            displayMode: true,
          });
          el.setAttribute("data-katex-rendered", "true");
          el.parentElement?.insertBefore(wrapper, el.nextSibling);
        } catch {
          // Fallback gracefully
        }
      }
    });
  }, []);

  // Intercept paste: if raw LaTeX is pasted, turn it into a dedicated block
  useEffect(() => {
    if (!editor) return;

    const domElement = editor.domElement;
    if (!domElement) return;

    const handlePaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text/plain") || "";
      if (!text) return;

      const isLatex = /(\\(text|times|frac|cdot|rightarrow|Delta|partial|sum|sqrt|alpha|beta|theta|ge|le|pm|int|nabla)|\^\{|_\{)/.test(text);

      if (isLatex && !text.includes("```")) {
        e.preventDefault();
        e.stopPropagation();

        const cleaned = cleanLatexSnippet(text);
        const currentBlock = editor.getTextCursorPosition().block;

        editor.insertBlocks(
          [
            {
              type: "codeBlock",
              props: { language: "latex" },
              content: [{ type: "text", text: cleaned, styles: {} }],
            },
          ],
          currentBlock,
          "after"
        );

        setTimeout(renderAllMath, 50);
      }
    };

    domElement.addEventListener("paste", handlePaste, true);
    return () => {
      domElement.removeEventListener("paste", handlePaste, true);
    };
  }, [editor, renderAllMath]);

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
          console.error("Failed to parse initial markdown template:", err);
        }
      })();
    }
  }, [editor, initialContentJson, initialMarkdown, onChangeDoc]);

  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      onChangeDoc(json, markdown);
      requestAnimationFrame(renderAllMath);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc, renderAllMath]);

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
