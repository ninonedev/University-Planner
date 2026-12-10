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
  if (typeof window === "undefined") return htmlText;

  const tpl = document.createElement("template");
  tpl.innerHTML = htmlText;
  const doc = tpl.content;
  doc.querySelectorAll("script, style, link, meta, noscript, iframe, object, embed").forEach((el) => el.remove());

  const processNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || "";
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const children = Array.from(el.childNodes).map(processNode).join("");

    switch (tag) {
      case "h1":
        return `\n\n# ${children.trim()}\n\n`;
      case "h2":
        return `\n\n## ${children.trim()}\n\n`;
      case "h3":
        return `\n\n### ${children.trim()}\n\n`;
      case "p":
        return `\n\n${children.trim()}\n\n`;
      case "li":
        return `* ${children.trim()}\n`;
      case "ul":
      case "ol":
        return `\n\n${children}\n\n`;
      case "strong":
      case "b":
        return ` **${children.trim()}** `;
      case "em":
      case "i":
        return ` *${children.trim()}* `;
      case "code":
        return ` \`${children.trim()}\` `;
      case "pre":
        return `\n\n\`\`\`\n${children.trim()}\n\`\`\`\n\n`;
      case "blockquote":
        return `\n\n> ${children.trim()}\n\n`;
      default:
        return children;
    }
  };

  return processNode(doc).replace(/\n{3,}/g, "\n\n").trim();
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
