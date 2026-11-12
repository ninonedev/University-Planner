import * as pdfjsLib from "pdfjs-dist";

// Serve local worker from /public so both web and Tauri offline builds work reliably
if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
}

export async function extractTextFromPdf(fileOrBlob: File | Blob): Promise<string> {
  const arrayBuffer = await fileOrBlob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  let fullText = "";

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageStrings = textContent.items
      .map((item: any) => ("str" in item ? item.str : ""))
      .join(" ");

    fullText += `\n--- Slide / Page ${pageNum} ---\n` + pageStrings + "\n";
  }

  return fullText.trim();
}
