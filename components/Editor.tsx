"use client";

import { useEffect, useImperativeHandle, forwardRef, useRef } from "react";
import "@blocknote/core/fonts/inter.css";
import { BlockNoteView } from "@blocknote/mantine";
import "@blocknote/mantine/style.css";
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

  const editor = useCreateBlockNote({
    initialContent: initialContentJson && initialContentJson.trim() !== "" && initialContentJson !== "[]"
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

  return (
    <div className="w-full h-full min-h-[500px]">
      <BlockNoteView editor={editor} theme="dark" />
    </div>
  );
});

export default Editor;
