const fs = require("fs");
const file = "components/LiquidGlassSidebar.tsx";
let src = fs.readFileSync(file, "utf8");

// 1. Add a crisp right border edge to the collapsed 64px rail spacer
const oldSpacer = '<div className="relative w-16 my-2 ml-2 shrink-0 z-50">';
const newSpacer = `<div className={\`relative w-16 my-2 ml-2 shrink-0 z-50 rounded-2xl \${collapsed ? "border border-white/[0.085]" : "border border-transparent"}\`}>`;
if (src.includes(oldSpacer)) {
  src = src.replace(oldSpacer, newSpacer);
  console.log("1/4 Added crisp border to collapsed 64px rail.");
}

// 2. Glide the collapse toggle button into the center of the 64px rail when collapsed
const oldToggle =
  'className={`absolute right-0 top-0.5 w-10 h-8 flex items-center justify-center rounded-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors duration-150 cursor-pointer active:scale-95`}';
const newToggle =
  'className={`absolute right-0 top-0.5 w-10 h-8 flex items-center justify-center rounded-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-[transform,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer active:scale-95 ${collapsed ? "-translate-x-[256px]" : "translate-x-0"}`}';
if (!src.includes(oldToggle)) throw new Error("Toggle button line not found");
src = src.replace(oldToggle, newToggle);
console.log("2/4 Fixed collapse toggle button glide.");

// 3. Shrink Quick Search to a centered 40px square when collapsed
const oldSearch =
  'className={`flex items-center h-9 rounded-[11px] text-xs text-zinc-300 hover:text-white apple-liquid-pill whitespace-nowrap overflow-hidden transition-colors duration-150 cursor-pointer hover:border-white/25 active:scale-[0.98] w-full pl-[13px] pr-2.5 gap-3`}';
const newSearch =
  'className={`flex items-center h-9 rounded-[11px] text-xs text-zinc-300 hover:text-white apple-liquid-pill whitespace-nowrap overflow-hidden transition-[width,padding,background-color,border-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer hover:border-white/25 active:scale-[0.98] ${collapsed ? "w-10 px-0 justify-center gap-0" : "w-full pl-[13px] pr-2.5 gap-3"}`}';
if (!src.includes(oldSearch)) throw new Error("Search button line not found");
src = src.replace(oldSearch, newSearch);
console.log("3/4 Fixed Quick Search collapsed width.");

// 4. Shrink active nav pill to 40px when collapsed (instead of left-0 right-0)
const oldPill = `          <div
            aria-hidden="true"
            style={{
              transform: \`translate3d(0, \${activePillRect.top}px, 0)\`,
              height: \`\${activePillRect.height}px\`,
              transition:
                "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="pointer-events-none absolute top-0 left-0 right-0 rounded-[11px] apple-liquid-glass-active shadow-lg z-0 will-change-transform"
          />`;
const newPill = `          <div
            aria-hidden="true"
            style={{
              transform: \`translate3d(0, \${activePillRect.top}px, 0)\`,
              width: collapsed ? "40px" : "100%",
              height: \`\${activePillRect.height}px\`,
              transition:
                "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1), height 200ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="pointer-events-none absolute top-0 left-0 rounded-[11px] apple-liquid-glass-active shadow-lg z-0 will-change-transform"
          />`;
if (!src.includes(oldPill)) throw new Error("Active pill block not found");
src = src.replace(oldPill, newPill);
console.log("4/4 Fixed active nav pill collapsed width.");

fs.writeFileSync(file, src, "utf8");
console.log("All 4 fixes applied cleanly.");
