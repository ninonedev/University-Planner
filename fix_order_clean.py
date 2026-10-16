with open("components/CourseBooksView.tsx", "r") as f:
    code = f.read()

import re

# 1. Remove all instances of the loadPageCount effect
code = re.sub(
    r'\s*// Automatically extract real page count from PDF\s*useEffect\(\(\) =>\s*\{[\s\S]*?loadPageCount[\s\S]*?\}, [activePdfUrl]\);',
    '',
    code
)

# 2. Find the exact line where activePdfUrl is declared with useState
match = re.search(r'const\s*\[\s*activePdfUrl\s*,\s*setActivePdfUrl\s*\]\s*=\s*useState[^;]+;', code)
if not match:
    print("Could not find activePdfUrl useState declaration")
    exit(1)

insert_pos = match.end()

effect_to_insert = """

  // Automatically extract real page count from PDF
  useEffect(() => {
    let cancelled = false;
    if (!activePdfUrl) return;

    const loadPageCount = async () => {
      try {
        if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
        }
        const loadingTask = pdfjsLib.getDocument(activePdfUrl);
        const doc = await loadingTask.promise;
        if (!cancelled && doc?.numPages) {
          setTotalPages(doc.numPages);
        }
      } catch (err) {
        console.warn("Could not retrieve PDF page count:", err);
      }
    };

    loadPageCount();

    return () => {
      cancelled = true;
    };
  }, [activePdfUrl]);"""

code = code[:insert_pos] + effect_to_insert + code[insert_pos:]

with open("components/CourseBooksView.tsx", "w") as f:
    f.write(code)

print("Successfully ordered: Effect is now placed strictly below activePdfUrl declaration.")
