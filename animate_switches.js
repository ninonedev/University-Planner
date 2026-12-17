const fs = require("fs");

const pagePath = "app/page.tsx";
let src = fs.readFileSync(pagePath, "utf8");

// Upgrade every role="switch" button to animate its thumb with translateX + cubic-bezier(0.22, 1, 0.36, 1)
const switchRegex = /(<button\s+[^>]*role="switch"[^>]*aria-checked=\{([^}]+)\}[\s\S]*?className=\{`w-10 h-6[\s\S]*?)(justify-end|justify-start)([\s\S]*?)(justify-end|justify-start)([\s\S]*?`\}>\s*<div className="w-4 h-4 rounded-full bg-white shadow-md" \/>\s*<\/button>)/g;

let count = 0;
src = src.replace(switchRegex, (match, beforeFirst, expr, firstJust, mid, secondJust, end) => {
  count++;
  const checkedExpr = expr.trim();
  const updated =
    beforeFirst
      .replace("transition cursor-pointer", "transition-[background-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.96] cursor-pointer")
      .replace("p-1", "p-1 relative") +
    "" +
    mid.replace(" : \"bg-white/10 ", " : \"bg-white/10 ") +
    "" +
    end.replace(
      '<div className="w-4 h-4 rounded-full bg-white shadow-md" />',
      `<div className={\`w-4 h-4 rounded-full bg-white shadow-md transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform \${${checkedExpr} ? "translate-x-4" : "translate-x-0"}\`} />`
    );
  return updated;
});

if (count === 0) {
  throw new Error("No role=\"switch\" toggles matched in app/page.tsx");
}

// Clean up any leftover double spaces inside className strings
src = src.replace(/  : "bg-white\/10  "/g, ' : "bg-white/10 "');

fs.writeFileSync(pagePath, src, "utf8");
console.log(`Updated ${count} switch toggles to fast-in slow-out glide.`);
