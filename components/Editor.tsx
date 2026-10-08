"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef, useState } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
import "katex/dist/katex.min.css";
import katex from "katex";
import { 
  BlockNoteSchema, 
  defaultBlockSpecs,
  filterSuggestionItems
} from "@blocknote/core";
import { 
  createReactBlockSpec, 
  useCreateBlockNote,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController
} from "@blocknote/react";

export interface EditorHandle {
  loadMarkdown: (md: string) => Promise<void>;
}

interface EditorProps {
  initialContentJson?: string;
  initialMarkdown?: string;
  onChangeDoc: (json: string, markdown: string) => void;
}

// Custom Math Block rendered via KaTeX
export const MathBlock = createReactBlockSpec(
  {
    type: "math",
    propSchema: {
      latex: {
        default: "\\Delta x \\cdot \\Delta(mv) \\ge \\frac{h}{4\\pi}",
      },
    },
    content: "none",
  },
  {
    render: (props) => {
      const [isEditing, setIsEditing] = useState(false);
      const [latexValue, setLatexValue] = useState(props.block.props.latex || "");
      const mathRef = useRef<HTMLDivElement>(null);

      useEffect(() => {
        setLatexValue(props.block.props.latex || "");
      }, [props.block.props.latex]);

      useEffect(() => {
        if (!isEditing && mathRef.current) {
          try {
            katex.render(props.block.props.latex || "", mathRef.current, {
              throwOnError: false,
              displayMode: true,
            });
          } catch (e) {
            console.error("KaTeX rendering error:", e);
          }
        }
      }, [props.block.props.latex, isEditing]);

      return (
        <div className="my-3 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] select-none shadow-sm">
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <input
                type="text"
                className="w-full p-2 text-sm font-mono rounded-lg bg-black/5 dark:bg-white/10 border border-[var(--border-color)] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
                value={latexValue}
                onChange={(e) => setLatexValue(e.target.value)}
                onBlur={() => {
                  props.editor.updateBlock(props.block, {
                    type: "math",
                    props: { latex: latexValue },
                  });
                  setIsEditing(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    props.editor.updateBlock(props.block, {
                      type: "math",
                      props: { latex: latexValue },
                    });
                    setIsEditing(false);
                  }
                }}
                autoFocus
                placeholder="LaTeX formula..."
              />
              <span className="text-xs text-stone-400">Press Enter or click outside to save</span>
            </div>
          ) : (
            <div
              className="cursor-pointer overflow-x-auto py-2 text-center hover:opacity-85 transition-opacity"
              onClick={() => setIsEditing(true)}
              title="Click to edit formula"
            >
              <div ref={mathRef} />
            </div>
          )}
        </div>
      );
    },
  }
);

const schema = BlockNoteSchema.create({
  blockSpecs: {
    ...defaultBlockSpecs,
    math: MathBlock,
  },
});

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
    schema,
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

  // Intercept paste at the editor DOM view level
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

        const isCurrentEmpty =
          !currentBlock.content ||
          (Array.isArray(currentBlock.content) && currentBlock.content.length === 0);

        if (isCurrentEmpty) {
          editor.updateBlock(currentBlock, {
            type: "math",
            props: { latex: cleaned },
          });
        } else {
          editor.insertBlocks(
            [
              {
                type: "math",
                props: { latex: cleaned },
              },
            ],
            currentBlock,
            "after"
          );
        }
      }
    };

    domElement.addEventListener("paste", handlePaste, true);
    return () => {
      domElement.removeEventListener("paste", handlePaste, true);
    };
  }, [editor]);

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
    };

    editor.onEditorContentChange(emitChanges);
  }, [editor, onChangeDoc]);

  const insertMathItem = {
    title: "Math Formula",
    onItemClick: () => {
      const currentBlock = editor.getTextCursorPosition().block;
      editor.insertBlocks(
        [
          {
            type: "math",
            props: { latex: "\\Delta x \\cdot \\Delta(mv) \\ge \\frac{h}{4\\pi}" },
          },
        ],
        currentBlock,
        "after"
      );
    },
    aliases: ["math", "latex", "formula", "equation"],
    group: "Advanced",
    subtext: "Render LaTeX mathematical equations",
  };

  return (
    <div className="w-full h-full min-h-[500px] bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-4 shadow-sm transition-colors duration-200">
      <BlockNoteView editor="{editor}" slashMenu="{false}" theme="{editorTheme}">
        <SuggestionMenuController getItems="{async" triggerCharacter="/">
            filterSuggestionItems(
              [...getDefaultReactSlashMenuItems(editor), insertMathItem],
              query
            )
          }
        />
      </BlockNoteView>
    </div>
  );
});

export default Editor;
