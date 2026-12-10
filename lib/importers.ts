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
  const ENTITY_MAP: Record<string, string> = {
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    "#39": "'",
  };

  let out = "";
  let inTag = false;
  let tagBuf = "";
  let skipDepth = 0;

  for (let i = 0; i < htmlText.length; i++) {
    const ch = htmlText[i];
    if (ch === "<") {
      inTag = true;
      tagBuf = "";
      continue;
    }
    if (ch === ">" && inTag) {
      inTag = false;
      const rawTag = tagBuf.trim().toLowerCase();
      const isClosing = rawTag.startsWith("/");
      const tagName = (isClosing ? rawTag.slice(1) : rawTag).split(/[\s/]/)[0];

      if (tagName === "script" || tagName === "style" || tagName === "noscript" || tagName === "iframe" || tagName === "object" || tagName === "embed") {
        if (isClosing) {
          skipDepth = Math.max(0, skipDepth - 1);
        } else if (!rawTag.endsWith("/")) {
          skipDepth++;
        }
      } else if (skipDepth === 0) {
        if (!isClosing && tagName === "h1") out += "\n\n# ";
        else if (!isClosing && tagName === "h2") out += "\n\n## ";
        else if (!isClosing && tagName === "h3") out += "\n\n### ";
        else if (!isClosing && tagName === "li") out += "\n* ";
        else if (!isClosing && tagName === "blockquote") out += "\n\n> ";
        else if (tagName === "br") out += "\n";
        else if (tagName === "p" || tagName === "div" || tagName === "ul" || tagName === "ol" || tagName === "pre" || tagName === "tr" || (isClosing && (tagName === "h1" || tagName === "h2" || tagName === "h3"))) {
          out += "\n\n";
        }
      }
      continue;
    }

    if (inTag) {
      tagBuf += ch;
    } else if (skipDepth === 0) {
      out += ch;
    }
  }

  out = out.replace(/&(nbsp|amp|lt|gt|quot|#39);/gi, (_, key: string) => ENTITY_MAP[key.toLowerCase()] ?? "");
  return out.replace(/\n{3,}/g, "\n\n").trim();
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
