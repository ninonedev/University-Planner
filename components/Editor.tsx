import { useGlidingIndicator } from "@/lib/motion";
"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useImperativeHandle, forwardRef, useRef, useState, useMemo } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { useCreateBlockNote } from "@blocknote/react";

export type EditorHandle = {
  loadMarkdown: (md: string) => Promise<void>;
  getMarkdown: () => Promise<string>;
};

export type EditorProps = {
  autoPair?: boolean;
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

  for (let i = 0; i < lines.length; i++) {
    let l = lines[i].trim();

    if (!l) {
      processedLines.push("<div class=\"h-2\"></div>");
      continue;
    }

    // Check for isolated '#' / '##' / '###' with title on next line
    if (/^#{1,3}$/.test(l)) {
      const level = l.length;
      let nextLine = "";
      while (i + 1 < lines.length && !nextLine) {
        i++;
        nextLine = lines[i].trim();
      }
      const title = nextLine || "";
      if (level === 3) {
        processedLines.push("<h3 class=\"text-xl font-bold mt-5 mb-2 text-amber-500\">" + title + "</h3>");
      } else if (level === 2) {
        processedLines.push("<h2 class=\"text-2xl font-bold mt-8 mb-3 pb-1 border-b border-[var(--border-color)]\">" + title + "</h2>");
      } else {
        processedLines.push("<h1 class=\"text-3xl font-extrabold mt-8 mb-3 tracking-tight\">" + title + "</h1>");
      }
      continue;
    }

    if (l.startsWith("### ")) {
      processedLines.push("<h3 class=\"text-xl font-bold mt-5 mb-2 text-amber-500\">" + l.slice(4) + "</h3>");
      continue;
    }
    if (l.startsWith("## ")) {
      processedLines.push("<h2 class=\"text-2xl font-bold mt-8 mb-3 pb-1 border-b border-[var(--border-color)]\">" + l.slice(3) + "</h2>");
      continue;
    }
    if (l.startsWith("# ")) {
      processedLines.push("<h1 class=\"text-3xl font-extrabold mt-8 mb-3 tracking-tight\">" + l.slice(2) + "</h1>");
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
      return "<button type=\"button\" data-slide-jump=\"" + p + "\" class=\"inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white transition cursor-pointer select-none mx-1\">Slide " + p + "</button>";
    });
    return finalHtml;
}

const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { initialContentJson, initialMarkdown, onChangeDoc, defaultMode, autoPair = true },
  ref
) {
  const isLoadedRef = useRef(false);
  const [editorTheme, setEditorTheme] = useState<"light" | "dark">("dark");
  const lastActiveBlockRef = useRef<any>(null);
  const onChangeDocRef = useRef(onChangeDoc);
  onChangeDocRef.current = onChangeDoc;
  const modeRef = useRef<"edit" | "preview">("edit");
  const [mode, setMode] = useState<"edit" | "preview">(() => {
  const {
    containerRef: editorModeDockRef,
    setItemRef: setEditorModeItemRef,
    rect: editorModePillRect,
  } = useGlidingIndicator<"edit" | "preview">(mode, []);
    if (typeof window !== "undefined") {
      // If we are on a lecture page or split view is in URL/DOM, default to edit
      const isLecture = window.location.pathname.includes("/lecture");
      const isSplitActive = document.querySelector("[data-workspace-split='true']");
      if (isLecture || isSplitActive) return "edit";
    }
    return "edit"; // Default to edit mode so writing notes is immediate
  });
  modeRef.current = mode;
  const [markdownContent, setMarkdownContent] = useState<string>(initialMarkdown || "");

  useEffect(() => {
    const updateTheme = () => {
      const activeTheme = document.documentElement.getAttribute("data-theme");
      setEditorTheme("dark");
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

  const safeInitialContent = useMemo(() => {
    if (!initialContentJson || initialContentJson.trim() === "" || initialContentJson === "[]") {
      return undefined;
    }
    try {
      const parsed = JSON.parse(initialContentJson);
      if (Array.isArray(parsed)) {
        return parsed.length > 0 ? parsed : undefined;
      }
      if (typeof parsed === "object" && parsed !== null) {
        return parsed;
      }
      return undefined;
    } catch (e) {
      console.warn("Could not parse initial editor JSON, defaulting to empty:", e);
      return undefined;
    }
  }, [initialContentJson]);

  const handleUploadImageFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.onload = () => {
        const rawDataUrl = reader.result as string;
        if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
          resolve(rawDataUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(rawDataUrl);
        img.onload = () => {
          const MAX_DIM = 1600;
          let { width, height } = img;
          if (width <= MAX_DIM && height <= MAX_DIM && file.size < 450 * 1024) {
            resolve(rawDataUrl);
            return;
          }
          if (width > height && width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const outMime = file.type === "image/png" ? "image/png" : "image/jpeg";
          resolve(canvas.toDataURL(outMime, 0.85));
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  };

  const photoInputRef = useRef<HTMLInputElement | null>(null);

    const normalizeExternalImageUrl = (rawUrl: string): string => {
    const trimmed = (rawUrl || "").trim();
    if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;
    try {
      const parsed = new URL(trimmed);
      // 1. Unwrap Google / Bing / DuckDuckGo image search redirect URLs
      const unwrapped =
        parsed.searchParams.get("imgurl") ||
        parsed.searchParams.get("mediaurl") ||
        parsed.searchParams.get("uddg");
      if (unwrapped) {
        return decodeURIComponent(unwrapped);
      }
      // 2. Convert Wikimedia / Wikipedia File: viewer pages into direct raw image streams
      const wikiMatch = parsed.pathname.match(/\/wiki\/(File:[^/?#]+)/i);
      if (wikiMatch && (parsed.hostname === "wikimedia.org" || parsed.hostname.endsWith(".wikimedia.org") || parsed.hostname === "wikipedia.org" || parsed.hostname.endsWith(".wikipedia.org"))) {
        return `${parsed.origin}/wiki/Special:FilePath/${wikiMatch[1]}`;
      }
    } catch {}
    return trimmed;
  };

  const handleResolveImageUrl = async (url: string): Promise<string> => {
    return normalizeExternalImageUrl(url);
  };

  const editor = useCreateBlockNote({
    initialContent: safeInitialContent,
    uploadFile: handleUploadImageFile,
    resolveFileUrl: handleResolveImageUrl,
  });

  // Automatically normalize pasted image URLs & disable referrer headers on editor <img> tags
  useEffect(() => {
    if (!editor) return;

    const patchEditorImages = () => {
      try {
        for (const block of editor.document) {
          if (block.type === "image" && typeof (block.props as any)?.url === "string") {
            const raw = (block.props as any).url;
            const clean = normalizeExternalImageUrl(raw);
            if (clean && clean !== raw) {
              editor.updateBlock(block, { props: { ...(block.props as any), url: clean } });
            }
          }
        }
      } catch {}

      if (editor.domElement) {
        editor.domElement.querySelectorAll("img").forEach((img) => {
          if (img.getAttribute("referrerpolicy") !== "no-referrer") {
            img.setAttribute("referrerpolicy", "no-referrer");
            const currentSrc = img.getAttribute("src");
            if (currentSrc && !currentSrc.startsWith("data:")) {
              img.setAttribute("src", currentSrc);
            }
          }
        });
      }
    };

    patchEditorImages();
    const unsub = editor.onChange(() => {
      patchEditorImages();
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, [editor]);

  // Auto-Pair Brackets & Quotes
  useEffect(() => {
    if (!editor || !editor.domElement || !autoPair) return;

    const openPairs: Record<string, string> = {
      "(": ")",
      "[": "]",
      "{": "}",
      '"': '"',
      "'": "'",
      "$": "$",
    };
    const closeToOpen: Record<string, string> = {
      ")": "(",
      "]": "[",
      "}": "}",
      '"': '"',
      "'": "'",
      "$": "$",
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey) return;

      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);

      // 1. Skip-over existing closing character when cursor is right in front of it
      if (closeToOpen[e.key] && range.collapsed) {
        const textNode = range.startContainer;
        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
          const text = textNode.textContent || "";
          if (text[range.startOffset] === e.key) {
            // For quotes and $, only skip if we are closing (preceded by content, not whitespace/opening)
            if (e.key === '"' || e.key === "'" || e.key === "$") {
              const prevChar = text[range.startOffset - 1] || "";
              if (!prevChar || /\s/.test(prevChar)) {
                // Treat as open quote instead of skip
              } else {
                e.preventDefault();
                range.setStart(textNode, range.startOffset + 1);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
                return;
              }
            } else {
              e.preventDefault();
              range.setStart(textNode, range.startOffset + 1);
              range.collapse(true);
              sel.removeAllRanges();
              sel.addRange(range);
              return;
            }
          }
        }
      }

            // 2. Backspace between an empty pair deletes both safely
      if (e.key === "Backspace" && range.collapsed) {
        const textNode = range.startContainer;
        if (textNode && textNode.nodeType === Node.TEXT_NODE) {
          const text = textNode.textContent || "";
          const prev = text[range.startOffset - 1];
          const next = text[range.startOffset];
          if (prev && openPairs[prev] && openPairs[prev] === next) {
            e.preventDefault();
            const targetOffset = Math.max(0, range.startOffset - 1);
            const before = text.slice(0, Math.max(0, range.startOffset - 1));
            const after = text.slice(range.startOffset + 1);
            textNode.textContent = before + after;

            const maxLen = (textNode.textContent || "").length;
            const safeOffset = Math.min(Math.max(0, targetOffset), maxLen);
            const newRange = document.createRange();
            try {
              newRange.setStart(textNode, safeOffset);
              newRange.collapse(true);
              sel.removeAllRanges();
              sel.addRange(newRange);
            } catch (err) {
              // Graceful fallback if DOM changed underneath
            }
            return;
          }
        }
      }

      // 3. Insert matching pair when typing opening bracket / quote
      if (openPairs[e.key]) {
        e.preventDefault();
        const close = openPairs[e.key];
        const selectedText = range.toString();
        const insertion = e.key + selectedText + close;

        const textNode = range.startContainer;
        if (range.collapsed && textNode && textNode.nodeType === Node.TEXT_NODE) {
          const text = textNode.textContent || "";
          const offset = range.startOffset;
          textNode.textContent = text.slice(0, offset) + insertion + text.slice(offset);

          const newRange = document.createRange();
          newRange.setStart(textNode, offset + 1);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
        } else {
          // Wrapped selection or non-text node
          const newNode = document.createTextNode(insertion);
          range.deleteContents();
          range.insertNode(newNode);

          const newRange = document.createRange();
          newRange.setStart(newNode, 1);
          if (selectedText.length > 0) {
            newRange.setEnd(newNode, 1 + selectedText.length);
          } else {
            newRange.collapse(true);
          }
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      }
    };

    const dom = editor.domElement;
    dom.addEventListener("keydown", handleKeyDown, true);
    return () => {
      dom.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [editor, autoPair]);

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
    async getMarkdown() {
      if (editor) {
        try {
          const md = editor.blocksToMarkdownLossy(editor.document);
          if (md && md.trim()) return md;
        } catch {}
      }
      return markdownContent || initialMarkdown || "";
    },
    async loadMarkdown(md: string) {
      const safeMd = typeof md === "string" ? md : "";
      setMarkdownContent(safeMd);
      if (!safeMd.trim()) {
        editor.replaceBlocks(editor.document, [{ type: "paragraph", content: [] }]);
        onChangeDoc("[]", "");
        return;
      }
      const blocks = await editor.tryParseMarkdownToBlocks(safeMd);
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
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let hasPendingFlush = false;

    const flushDoc = () => {
      hasPendingFlush = false;
      try {
        const json = JSON.stringify(editor.document);
        const md = editor.blocksToMarkdownLossy(editor.document);
        if (modeRef.current === "preview") {
          setMarkdownContent(md);
        }
        onChangeDocRef.current(json, md);
      } catch (err) {
        console.error("Change sync error:", err);
      }
    };

    const emitChanges = () => {
      hasPendingFlush = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(flushDoc, 350);
    };

    const unsubscribe: unknown = editor.onEditorContentChange(emitChanges);
    return () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
        debounceTimer = null;
      }
      if (hasPendingFlush) {
        flushDoc();
      }
      if (typeof unsubscribe === "function") {
        unsubscribe();
      }
    };
  }, [editor]);

  const extractMarkdown = async (): Promise<string> => {
    if (!editor) return markdownContent || "";
    try {
      const res = editor.blocksToMarkdownLossy(editor.document);
      const md = (res && typeof (res as any).then === "function") ? await res : res;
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
    const trackCursor = () => {
      if (!editor) return;
      try {
        const pos = editor.getTextCursorPosition();
        if (pos?.block) {
          lastActiveBlockRef.current = pos.block;
        }
      } catch {}
    };

    const handleInsertPin = async (e: any) => {
      const page = e.detail?.page;
      if (!page) return;
      const tag = " [Slide " + page + "] ";

      if (editor) {
        try {
          let targetBlock = null;
          try {
            targetBlock = editor.getTextCursorPosition()?.block || null;
          } catch {}
          if (!targetBlock && lastActiveBlockRef.current?.id) {
            targetBlock =
              editor.document.find((b: any) => b.id === lastActiveBlockRef.current.id) ||
              null;
          }
          if (!targetBlock) {
            targetBlock = editor.document[editor.document.length - 1];
          }

          if (targetBlock && Array.isArray(targetBlock.content)) {
            editor.updateBlock(targetBlock, {
              content: [...targetBlock.content, { type: "text", text: tag, styles: {} }],
            });
            lastActiveBlockRef.current = targetBlock;
          } else if (targetBlock) {
            editor.insertBlocks(
              [{ type: "paragraph", content: [{ type: "text", text: tag, styles: {} }] }],
              targetBlock,
              "after"
            );
          }

          const md = editor.blocksToMarkdownLossy(editor.document);
          const json = JSON.stringify(editor.document);
          setMarkdownContent(md);
          onChangeDocRef.current(json, md);
          return;
        } catch (err) {
          console.error("Error inserting slide pin into editor:", err);
        }
      }

      setMarkdownContent((prev) => {
        const updated = prev + tag;
        const preservedJson = initialContentJson || "[]";
        onChangeDocRef.current(preservedJson, updated);
        return updated;
      });
    };

    const dom = editor?.domElement;
    dom?.addEventListener("pointerup", trackCursor);
    dom?.addEventListener("keyup", trackCursor);
    window.addEventListener("insert-slide-pin", handleInsertPin);
    return () => {
      dom?.removeEventListener("pointerup", trackCursor);
      dom?.removeEventListener("keyup", trackCursor);
      window.removeEventListener("insert-slide-pin", handleInsertPin);
    };
  }, [editor, initialContentJson]);

  const renderedHtml = useMemo(() => {
    if (mode !== "preview") return "";
    const sourceText = markdownContent || initialMarkdown || "";
    const html = compileDocumentSafely(sourceText);
    return html.replace(/\[Slide\s*(\d+)\]/gi, (match, p) => {
      return "<button type=\"button\" data-slide-jump=\"" + p + "\" class=\"inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-amber-500/20 text-amber-500 border border-amber-500/40 hover:bg-amber-500 hover:text-white transition cursor-pointer select-none mx-1 shadow-xs\">Slide " + p + "</button>";
    });
  }, [mode, markdownContent, initialMarkdown]);

  
      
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

  const {
    containerRef: editorModeDockRef,
    setItemRef: setEditorModeItemRef,
    rect: editorModePillRect,
  } = useGlidingIndicator<"edit" | "preview">(mode, []);

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between p-2 rounded-2xl apple-liquid-glass border border-white/10 backdrop-blur-xl mb-3 shadow-md">
        <div
          ref={editorModeDockRef as React.RefObject<HTMLDivElement>}
          className="relative flex items-center p-1 rounded-xl bg-black/40 border border-white/10 backdrop-blur-md shadow-inner"
        >
          {editorModePillRect.ready && (
            <div
              aria-hidden="true"
              style={{
                transform: `translate3d(${editorModePillRect.left}px, ${editorModePillRect.top}px, 0)`,
                width: `${editorModePillRect.width}px`,
                height: `${editorModePillRect.height}px`,
                transition:
                  "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="pointer-events-none absolute top-0 left-0 rounded-xl apple-liquid-glass-active shadow-lg z-0 will-change-transform"
            />
          )}
          <button
            ref={setEditorModeItemRef("edit")}
            type="button"
            onClick={() => handleToggleMode("edit")}
            className={
              "relative z-10 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer " +
              (mode === "edit" ? "text-white" : "text-zinc-400 hover:text-white")
            }
          >
            Lecture Mode
          </button>
          <button
            ref={setEditorModeItemRef("preview")}
            type="button"
            onClick={() => handleToggleMode("preview")}
            className={
              "relative z-10 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-200 cursor-pointer " +
              (mode === "preview" ? "text-white" : "text-zinc-400 hover:text-white")
            }
          >
            Study Mode
          </button>
        </div>
        <div className="flex items-center gap-2.5 pr-1">
          {mode === "edit" && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file || !editor) return;
                  try {
                    const dataUrl = await handleUploadImageFile(file);
                    const currentBlock = editor.getTextCursorPosition()?.block;
                    const newBlock = {
                      type: "image" as const,
                      props: { url: dataUrl, caption: file.name.replace(/\.[^.]+$/, "") },
                    };
                    if (currentBlock) {
                      editor.insertBlocks([newBlock], currentBlock, "after");
                    } else {
                      editor.insertBlocks([newBlock], editor.document[editor.document.length - 1], "after");
                    }
                  } catch (err) {
                    console.error("Photo insert failed:", err);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs font-semibold transition cursor-pointer active:scale-95"
                title="Insert Photo from Mac"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Photo</span>
              </button>
            </>
          )}
          <span className="hidden sm:inline text-xs font-mono text-zinc-400 select-none">
            {mode === "preview" ? "Study Mode: Rendered formulas & clean reading" : "Lecture Mode: Fast note-taking & Markdown editing"}
          </span>
        </div>
      </div>

      <div className="w-full min-h-[500px] py-4 bg-transparent border-0 shadow-none">
        {mode === "edit" ? (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && editor) {
                editor.focus();
              }
            }}
            onKeyDown={(e) => {
              if (!editor) return;

              // Handle Shift+Enter: Insert inline soft break inside current block
              if (e.key === "Enter" && e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                const activeBlock = editor.getTextCursorPosition()?.block;
                if (activeBlock) {
                  const currentContent = Array.isArray(activeBlock.content) ? activeBlock.content : [];
                  const lastPiece = currentContent[currentContent.length - 1];
                  if (lastPiece && typeof lastPiece === "object" && lastPiece.type === "text") {
                    lastPiece.text += "\n";
                    editor.updateBlock(activeBlock, { content: [...currentContent] });
                  } else {
                    editor.updateBlock(activeBlock, {
                      content: [...currentContent, { type: "text", text: "\n", styles: {} }],
                    });
                  }
                }
                return;
              }

              // Handle Enter on List Items: continue list instead of breaking out to standard block
              if (e.key === "Enter" && !e.shiftKey) {
                const activeBlock = editor.getTextCursorPosition()?.block;
                if (
                  activeBlock &&
                  (activeBlock.type === "bulletListItem" || activeBlock.type === "numberedListItem")
                ) {
                  const hasContent = Array.isArray(activeBlock.content) && activeBlock.content.length > 0 &&
                    activeBlock.content.some((c: any) => c.text && c.text.trim().length > 0);

                  // If current list item has text, create a matching list item below it
                  if (hasContent) {
                    e.preventDefault();
                    e.stopPropagation();
                    editor.insertBlocks(
                      [{ type: activeBlock.type, content: [{ type: "text", text: "", styles: {} }] }],
                      activeBlock,
                      "after"
                    );
                    setTimeout(() => {
                      try {
                        const docs = editor.document;
                        const idx = docs.findIndex((b) => b.id === activeBlock.id);
                        if (idx !== -1 && docs[idx + 1]) {
                          editor.setTextCursorPosition(docs[idx + 1], "start");
                        }
                      } catch {}
                    }, 0);
                  }
                }
              }
            }}
            className="w-full min-h-[500px]"
          >
            <BlockNoteView editor={editor} theme={editorTheme} />
          </div>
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
