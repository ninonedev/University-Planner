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
  defaultMode?: "edit" | "preview";
  initialContentJson?: string;
  initialMarkdown?: string;
  onChangeDoc: (json: string, markdown: string) => void;
};

// 1. Clean math expression before passing to KaTeX
function cleanFormula(raw: string): string {
  let s = raw.trim();

  // Strip broken HTML artifacts if already leaked
  s = s.replace(/style="color:[^"]*"/g, "");
  s = s.replace(/[<>"]/g, "");

  // Fix OCR pipe characters
  s = s.replace(/\|text/g, "\\text");
  s = s.replace(/\|rightarrow/g, "\\rightarrow");
  s = s.replace(/\|cdot/g, "\\cdot");
  s = s.replace(/\|times/g, "\\times");

  // Fix arrows & operations
  s = s.replace(/→|->/g, "\\rightarrow ");
  s = s.replace(/⇌/g, "\\rightleftharpoons ");
  s = s.replace(/·/g, "\\cdot ");
  s = s.replace(/×/g, "\\times ");

  // Fix common broken exponents/subscripts
  s = s.replace(/\}([0-9]+)/g, "}_$1");
  s = s.replace(/\s*\*\s*([0-9]+)/g, "_$1");
  s = s.replace(/\s*\*\s*/g, " \\cdot ");

  // Balance unmatched closing braces
  const openBraces = (s.match(/\{/g) || []).length;
  const closeBraces = (s.match(/\}/g) || []).length;
  if (closeBraces > openBraces) {
    for (let i = 0; i < closeBraces - openBraces; i++) {
      s = s.replace(/\}(?=[^\}]*$)/, "");
    }
  } else if (openBraces > closeBraces) {
    s += "}".repeat(openBraces - closeBraces);
  }

  return s;
}

function renderKaTeXSafe(tex: string, displayMode: boolean): string {
  const cleaned = cleanFormula(tex);
  try {
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: true,
      macros: {
        "\\text": "\\mathrm",
      },
    });
  } catch {
    return "<code>" + tex + "</code>";
  }
}

// 2. Token-based document compiler: isolates math BEFORE formatting text
function compileDocumentSafely(content: string): string {
  if (!content) return "<p class=\"text-stone-400 italic\">No content to preview.</p>";

  const mathTokens: string[] = [];

  // Helper to store rendered formula and return unique placeholder
  const storeToken = (rawMath: string, isBlock: boolean) => {
    const rendered = renderKaTeXSafe(rawMath, isBlock);
    const id = "___MATH_TOKEN_" + mathTokens.length + "___";
    if (isBlock) {
      mathTokens.push("<div class=\"my-3 p-3 overflow-x-auto text-center rounded-xl bg-black/5 dark:bg-white/5 border border-[var(--border-color)]\">" + rendered + "</div>");
    } else {
      mathTokens.push(rendered);
    }
    return id;
  };

  let text = content;

  // Clean trailing line backslashes
  text = text.replace(/\\(?=[\r\n]|$)/g, "");

  // Extract display math: $$ ... $$
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, eq) => storeToken(eq, true));

  // Extract inline math: $ ... $
  text = text.replace(/\$([^$\n]+?)\$/g, (_, eq) => storeToken(eq, false));

  // Process text line by line
  const lines = text.split(/\r?\n/);
  const processedLines: string[] = [];

  for (let rawLine of lines) {
    let l = rawLine.trim();

    if (!l) {
      processedLines.push("<div class=\"h-2\"></div>");
      continue;
    }

    if (l.startsWith("### ")) {
      processedLines.push("<h3 class=\"text-lg font-bold mt-4 mb-2\">" + l.slice(4) + "</h3>");
      continue;
    }
    if (l.startsWith("## ")) {
      processedLines.push("<h2 class=\"text-xl font-bold mt-6 mb-3 pb-1 border-b border-[var(--border-color)]\">" + l.slice(3) + "</h2>");
      continue;
    }
    if (l.startsWith("# ")) {
      processedLines.push("<h1 class=\"text-2xl font-extrabold mt-8 mb-4\">" + l.slice(2) + "</h1>");
      continue;
    }

    let prefix = "";
    if (/^\d+\.\s/.test(l)) {
      const match = l.match(/^(\d+\.\s+)(.*)/);
      if (match) {
        prefix = "<span class=\"font-semibold text-amber-500 mr-2\">" + match[1] + "</span>";
        l = match[2];
      }
    } else if (/^[-*]\s/.test(l)) {
      prefix = "<span class=\"text-amber-500 mr-2\">•</span>";
      l = l.replace(/^[-*]\s+/, "");
    }

    // Markdown styling
    l = l.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    l = l.replace(/\*(.*?)\*/g, "<em>$1</em>");

    processedLines.push("<p class=\"my-1 leading-relaxed\">" + prefix + l + "</p>");
  }

  let finalHtml = processedLines.join("\n");

  // Re-inject rendered math tokens into clean placeholders
  for (let i = 0; i < mathTokens.length; i++) {
    const id = "___MATH_TOKEN_" + i + "___";
    finalHtml = finalHtml.replaceAll(id, mathTokens[i]);
  }

  finalHtml = finalHtml.replace(/\[Slide\s*(\d+)\]/gi, (match, p) => {
      return "<button type=\"button\" data-slide-jump=\"" + p + "\" class=\"inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white transition cursor-pointer select-none mx-1\">📌 Slide " + p + "</button>";
    });
    return finalHtml;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor({ initialContentJson, initialMarkdown, onChangeDoc, defaultMode },
  ref
) {
  const isLoadedRef = useRef(false);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  const lastActiveBlockRef = useRef<any>(null);
  const [mode, setMode] = useState<"edit" | "preview">(() => {
    if (typeof window !== "undefined") {
      // If we are on a lecture page or split view is in URL/DOM, default to edit
      const isLecture = window.location.pathname.includes("/lecture");
      const isSplitActive = document.querySelector("[data-workspace-split='true']");
      if (isLecture || isSplitActive) return "edit";
    }
    return "edit"; // Default to edit mode so writing notes is immediate
  });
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
    let debounceTimer: any = null;
    const emitChanges = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        try {
          const json = JSON.stringify(editor.document);
          const md = editor.blocksToMarkdownLossy(editor.document);
          if (mode === "preview") {
            setMarkdownContent(md);
          }
          onChangeDoc(json, md);
        } catch (err) {
          console.error("Change sync error:", err);
        }
      }, 350);
    };

    editor.onEditorContentChange(emitChanges);
    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }, [editor, onChangeDoc]);

  const extractMarkdown = async (): Promise<string> => {
    if (!editor) return markdownContent || "";
    try {
      const res = editor.blocksToMarkdownLossy(editor.document);
      const md = typeof res?.then === "function" ? await res : res;
      if (md && typeof md === "string" && md.trim() !== "") return md;
    } catch {}

    // Direct block AST traversal fallback
    try {
      const extractText = (content: any): string => {
        if (!content) return "";
        if (typeof content === "string") return content;
        if (Array.isArray(content)) {
          return content.map((item: any) => {
            if (typeof item === "string") return item;
            if (item?.type === "link") return extractText(item.content);
            return item?.text || "";
          }).join("");
        }
        return "";
      };

      const lines: string[] = [];
      const traverse = (blocks: any[]) => {
        for (const b of blocks || []) {
          const txt = extractText(b.content);
          if (b.type === "heading") {
            const level = b.props?.level || 1;
            lines.push("#".repeat(level) + " " + txt);
          } else if (b.type === "bulletListItem") {
            lines.push("* " + txt);
          } else if (b.type === "numberedListItem") {
            lines.push("1. " + txt);
          } else if (txt.trim()) {
            lines.push(txt);
          }
          if (b.children && b.children.length > 0) {
            traverse(b.children);
          }
        }
      };
      traverse(editor.document);
      const combined = lines.join("\n\n");
      if (combined.trim()) return combined;
    } catch {}

    return markdownContent || "";
  };

  const handleToggleMode = async (newMode: "edit" | "preview") => {
    if (newMode === "preview") {
      const md = await extractMarkdown();
      setMarkdownContent(md);
    }
    setMode(newMode);
  };

  
  useEffect(() => {
    const handleInsertPin = (e: any) => {
      const page = e.detail?.page;
      if (!page) return;
      const tag = " [Slide " + page + "] ";

      if (mode === "edit" && editor) {
        try {
          // 1. Try current cursor, fall back to last active block, only then use bottom block
          const activeBlock =
            editor.getTextCursorPosition()?.block ||
            lastActiveBlockRef.current ||
            editor.document[editor.document.length - 1];

          if (activeBlock) {
            // Insert inline into current block if it has text content
            const content = Array.isArray(activeBlock.content) ? [...activeBlock.content] : [];
            editor.updateBlock(activeBlock, {
              content: [...content, { type: "text", text: tag, styles: {} }],
            });
            // Keep active block tracking intact
            lastActiveBlockRef.current = activeBlock;
          } else {
            editor.insertBlocks(
              [{ type: "paragraph", content: [{ type: "text", text: tag, styles: {} }] }],
              editor.document[editor.document.length - 1],
              "after"
            );
          }

          const md = editor.blocksToMarkdownLossy(editor.document);
          const json = JSON.stringify(editor.document);
          setMarkdownContent(md);
          onChangeDoc(json, md);
        } catch (err) {
          console.error("Error inserting slide pin:", err);
        }
      } else {
        setMarkdownContent((prev) => {
          const updated = prev + tag;
          onChangeDoc("[]", updated);
          return updated;
        });
      }
    };

    // Track active block as the user clicks/types in editor
    const trackCursor = () => {
      if (editor) {
        const pos = editor.getTextCursorPosition();
        if (pos?.block) {
          lastActiveBlockRef.current = pos.block;
        }
      }
    };

    // removed selectionchange loop
    window.addEventListener("insert-slide-pin", handleInsertPin);
    return () => {
      // removed selectionchange loop
      window.removeEventListener("insert-slide-pin", handleInsertPin);
    };
  }, [editor, mode, onChangeDoc]);

  const renderedHtml = useMemo(() => {
    if (mode !== "preview") return "";
    const sourceText = markdownContent || initialMarkdown || "";
    let html = compileDocumentSafely(sourceText);
    return html.replace(/\[Slide\s*(\d+)\]/gi, (match, p) => {
      return "<button type=\"button\" data-slide-jump=\"" + p + "\" class=\"inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-amber-500/20 text-amber-500 border border-amber-500/40 hover:bg-amber-500 hover:text-white transition cursor-pointer select-none mx-1 shadow-xs\">📌 Slide " + p + "</button>";
    });
  }, [mode, markdownContent, initialMarkdown]);

  
      const handleEditorContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!editor) return;

    const target = e.target as HTMLElement;

    // 1. If clicking inside any block's content or text, do not intervene: let native browser/ProseMirror cursor take over
    if (target.closest(".bn-block-content") || target.closest(".bn-inline-content") || target.closest("[contenteditable='true']")) {
      return;
    }

    // 2. If clicking on a block row's gutter/empty side area, focus that specific block
    const blockRow = target.closest("[data-node-type='blockContainer'], [data-id]");
    if (blockRow) {
      const blockId = blockRow.getAttribute("data-id");
      if (blockId) {
        try {
          const targetBlock = editor.getBlock(blockId);
          if (targetBlock) {
            editor.focus();
            editor.setTextCursorPosition(targetBlock, "end");
            return;
          }
        } catch {}
      }
    }

    // 3. Only if clicking in the blank space completely below the entire document:
    const editorEl = (e.currentTarget.querySelector(".bn-editor") || e.currentTarget) as HTMLElement;
    const rect = editorEl.getBoundingClientRect();

    // If the click is vertically below all blocks, append or jump to the very bottom
    if (e.clientY >= rect.bottom - 40 || target === e.currentTarget) {
      const doc = editor.document;
      if (!doc || doc.length === 0) return;
      
      const lastBlock = doc[doc.length - 1];
      const isEmpty =
        !lastBlock.content ||
        (Array.isArray(lastBlock.content) &&
          (lastBlock.content.length === 0 ||
            (lastBlock.content.length === 1 &&
              typeof (lastBlock.content[0] as any).text === "string" &&
              (lastBlock.content[0] as any).text.trim() === "")));

      editor.focus();
      if (isEmpty) {
        editor.setTextCursorPosition(lastBlock, "end");
      } else {
        editor.insertBlocks([{ type: "paragraph", content: [] }], lastBlock, "after");
        const newDoc = editor.document;
        const newLast = newDoc[newDoc.length - 1];
        if (newLast) {
          editor.setTextCursorPosition(newLast, "end");
        }
      }
    }
  };

  const handlePreviewContainerClick = (e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest("[data-slide-jump]");
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      const pageStr = btn.getAttribute("data-slide-jump");
      const page = parseInt(pageStr || "1", 10);
      if (!isNaN(page)) {
        window.dispatchEvent(new CustomEvent("jump-to-slide", { detail: { page } }));
      }
    }
  };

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
            Lecture Mode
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
            Study Mode
          </button>
        </div>
        <span className="text-xs text-stone-400">
          {mode === "preview" ? "Study Mode: Rendered formulas & clean reading" : "Lecture Mode: Fast note-taking & Markdown editing"}
        </span>
      </div>

      <div className="w-full min-h-[500px] py-4 bg-transparent border-0 shadow-none">
        {mode === "edit" ? (
          <div onClick={handleEditorContainerClick} className="w-full min-h-[500px] cursor-text pb-64"><BlockNoteView editor={editor} theme={editorTheme} /></div>
        ) : (
          <div
            onClick={handlePreviewContainerClick}
            className="w-full text-base leading-relaxed text-stone-900 dark:text-stone-100 select-text cursor-default space-y-3 px-2 sm:px-4"
            dangerouslySetInnerHTML={{ __html: renderedHtml || "<p class='text-stone-400 italic'>No notes recorded yet.</p>" }}
          />
        )}
      </div>
    </div>
  );
});

export default Editor;
