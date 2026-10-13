with open("components/Editor.tsx", "r") as f:
    code = f.read()

import re

# 1. Synchronous extraction logic
new_extract_section = """  const syncExtractMarkdown = (): string => {
    if (!editor) return markdownContent || initialMarkdown || "";

    try {
      const res = editor.blocksToMarkdownLossy(editor.document);
      if (typeof res === "string" && res.trim() !== "") return res;
    } catch {}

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
      const combined = lines.join("\\n\\n");
      if (combined.trim()) return combined;
    } catch {}

    return markdownContent || initialMarkdown || "";
  };

  const handleToggleMode = (newMode: "edit" | "preview") => {
    if (newMode === "preview") {
      const md = syncExtractMarkdown();
      if (md) setMarkdownContent(md);
    }
    setMode(newMode);
  };"""

# Replace existing extractMarkdown / handleToggleMode blocks
pattern_toggle = r"const extractMarkdown[\s\S]*?const handleToggleMode =[\s\S]*?setMode\(newMode\);\s*\};"
code = re.sub(pattern_toggle, new_extract_section, code, count=1)

# 2. Update renderedHtml useMemo to call syncExtractMarkdown synchronously
new_memo = """  const renderedHtml = useMemo(() => {
    if (mode !== "preview") return "";
    const textToRender = syncExtractMarkdown() || markdownContent || initialMarkdown || "";
    const html = compileDocumentSafely(textToRender);
    return html.replace(/\\[Slide\\s*(\\d+)\\]/gi, (match, p) => {
      return "<button type=\\"button\\" data-slide-jump=\\"" + p + "\\" class=\\"inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-amber-500/20 text-amber-500 border border-amber-500/40 hover:bg-amber-500 hover:text-white transition cursor-pointer select-none mx-1 shadow-xs\\">📌 Slide " + p + "</button>";
    });
  }, [mode, markdownContent, initialMarkdown, editor?.document]);"""

pattern_memo = r"const renderedHtml = useMemo\(\(\) => \{[\s\S]*?\}, \[[^\]]*\]\);"
code = re.sub(pattern_memo, new_memo, code, count=1)

with open("components/Editor.tsx", "w") as f:
    f.write(code)

print("Synchronous markdown extractor installed successfully!")
