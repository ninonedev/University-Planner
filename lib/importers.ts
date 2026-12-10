import mammoth from "mammoth";
import { saveNoteFile } from "@/lib/storage";

export interface ImportedNotePayload {
  id: string;
  title: string;
  markdown: string;
  jsonContent: string;
}

export function csvToMarkdownTable(csvText: string): string {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return "";

  const parseRow = (rowStr: string): string[] => {
    const result: string[] = [];
    let current = "";
    let insideQuotes = false;

    for (let i = 0; i < rowStr.length; i++) {
      const char = rowStr[i];
      if (char === '"' || char === "'") {
        insideQuotes = !insideQuotes;
      } else if (char === "," && !insideQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const parsed = lines.map(parseRow);
  const maxCols = Math.max(...parsed.map((r) => r.length));

  if (maxCols === 0) return "";

  const padRow = (r: string[]) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push("");
    return `| ${padded.map((c) => c.replace(/\\/g, "\\\\").replace(/\|/g, "\\|")).join(" | ")} |`;
  };

  const header = padRow(parsed[0]);
  const separator = `| ${new Array(maxCols).fill("---").join(" | ")} |`;
  const body = parsed.slice(1).map(padRow).join("\n");

  return `${header}\n${separator}${body ? `\n${body}` : ""}`;
}

export function htmlToCleanMarkdown(htmlText: string): string {
  const decodeEntities = (str: string): string =>
    str
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");

  let text = htmlText
    .replace(/<(script|style|noscript|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(link|meta)[^>]*>/gi, "")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, "\n\n```\n$1\n```\n\n")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n\n> $1\n\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "* $1\n")
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, " **$2** ")
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, " *$2* ")
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, " `$1` ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(p|div|ul|ol|section|article|header|footer|tr)[^>]*>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");

  text = decodeEntities(text);
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

export async function parseFileToNote(file: File): Promise<ImportedNotePayload> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const baseName = file.name.replace(/\.[^/.]+$/, "");
  const noteId = `note_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  let markdown = "";

  if (ext === "md" || ext === "txt") {
    markdown = await file.text();
  } else if (ext === "csv") {
    const rawCsv = await file.text();
    const tableMd = csvToMarkdownTable(rawCsv);
    markdown = `# ${baseName}\n\n${tableMd}`;
  } else if (ext === "html" || ext === "htm") {
    const rawHtml = await file.text();
    markdown = htmlToCleanMarkdown(rawHtml);
  } else if (ext === "docx") {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    markdown = htmlToCleanMarkdown(result.value || "");
  } else {
    throw new Error(`Unsupported file extension: .${ext}`);
  }

  const jsonContent = JSON.stringify({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: markdown.slice(0, 500) }]
      }
    ]
  });

  return {
    id: noteId,
    title: baseName,
    markdown,
    jsonContent
  };
}
