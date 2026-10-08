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
      const blocks = await editor.tryParseMarkdownToBlocks(md);
      editor.replaceBlocks(editor.document, blocks);
      const markdown = await editor.blocksToMarkdownLossy(blocks);
      onChangeDoc(JSON.stringify(blocks), markdown);
    },
  }));

  // Render all math expressions ($...$ and $$...$$) in the DOM
  const renderMathInDOM = useCallback(() => {
    if (!containerRef.current) return;

    // Scan text blocks inside the editor
    const textNodes: Text[] = [];
    const walker = document.createTreeWalker(
      containerRef.current,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          const parent = node.parentElement;
          if (
            parent?.closest(".katex") ||
            parent?.closest("code") ||
            parent?.closest(".bn-editor-slash-menu") ||
            parent?.getAttribute("contenteditable") === "false"
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          if (node.nodeValue && /\$.+?\$/.test(node.nodeValue)) {
            return NodeFilter.FILTER_ACCEPT;
          }
          return NodeFilter.FILTER_REJECT;
        },
      }
    );

    let currNode = walker.nextNode();
    while (currNode) {
      textNodes.push(currNode as Text);
      currNode = walker.nextNode();
    }

    for (const textNode of textNodes) {
      const parent = textNode.parentNode;
      if (!parent || !textNode.nodeValue) continue;

      const raw = textNode.nodeValue;
      const regex = /(\$\$[\s\S]+?\$\$|\$.+?\$)/g;
      const parts = raw.split(regex);
      if (parts.length <= 1) continue;

      const fragment = document.createDocumentFragment();

      for (const part of parts) {
        if (!part) continue;

        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const math = part.slice(2, -2).trim();
          const span = document.createElement("span");
          span.contentEditable = "false";
          span.className = "inline-block my-1 px-1";
          try {
            katex.render(math, span, { displayMode: true, throwOnError: false });
            fragment.appendChild(span);
          } catch {
            fragment.appendChild(document.createTextNode(part));
          }
        } else if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          const math = part.slice(1, -1).trim();
          const span = document.createElement("span");
          span.contentEditable = "false";
          span.className = "inline-block px-0.5";
          try {
            katex.render(math, span, { displayMode: false, throwOnError: false });
            fragment.appendChild(span);
          } catch {
            fragment.appendChild(document.createTextNode(part));
          }
        } else {
          fragment.appendChild(document.createTextNode(part));
        }
      }

      parent.replaceChild(fragment, textNode);
    }
  }, []);

  // Intercept Markdown paste to convert into native blocks then trigger math render
  useEffect(() => {
    if (!editor) return;
    const dom = editor.domElement;
    if (!dom) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text/plain") || "";
      if (!text) return;

      // Check if text has Markdown structure or math symbols
      const hasMathOrMarkdown = /(\$|#|\*\*|- |\d+\. )/.test(text) && text.length > 80;
      if (hasMathOrMarkdown) {
        e.preventDefault();
        e.stopPropagation();

        try {
          const blocks = await editor.tryParseMarkdownToBlocks(text);
          if (blocks && blocks.length > 0) {
            const currentBlock = editor.getTextCursorPosition().block;
            editor.insertBlocks(blocks, currentBlock, "after");
            setTimeout(renderMathInDOM, 60);
          }
        } catch {
          // If markdown parse fails, fallback to standard insertion
          editor.insertBlocks(
            [{ type: "paragraph", content: text }],
            editor.getTextCursorPosition().block,
            "after"
          );
        }
      }
    };

    dom.addEventListener("paste", handlePaste, true);
    return () => dom.removeEventListener("paste", handlePaste, true);
  }, [editor, renderMathInDOM]);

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
            setTimeout(renderMathInDOM, 100);
          }
        } catch (err) {
          console.error("Failed to parse initial markdown:", err);
        }
      })();
    }
  }, [editor, initialContentJson, initialMarkdown, onChangeDoc, renderMathInDOM]);

  // Save changes and update math display
  useEffect(() => {
    const emitChanges = async () => {
      const markdown = await editor.blocksToMarkdownLossy(editor.document);
      const json = JSON.stringify(editor.document);
      onChangeDoc(json, markdown);
      requestAnimationFrame(renderMathInDOM);
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc, renderMathInDOM]);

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
