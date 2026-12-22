const fs = require("fs");
const file = "components/LiquidGlassSidebar.tsx";
let src = fs.readFileSync(file, "utf8");

// 1. Wrap <aside> in a fixed w-16 flex spacer and glide the panel via GPU clip-path
const asideRegex = /<aside\s+className=\{`relative my-2 ml-2 flex flex-col shrink-0[\s\S]*?`\}>\s*/;
const asideMatch = src.match(asideRegex);

if (!asideMatch) {
  throw new Error("Could not find <aside> opening tag in LiquidGlassSidebar.tsx");
}

const newAsideOpen = `<div className="relative w-16 my-2 ml-2 shrink-0 z-30">
    <aside
      style={{
        clipPath: collapsed
          ? "inset(0 256px 0 0 round 16px)"
          : "inset(0 0 0 0 round 16px)",
      }}
      className={\`absolute left-0 top-0 bottom-0 w-80 flex flex-col apple-liquid-panel rounded-2xl p-3 select-none text-[var(--text-main)] z-30 overflow-hidden transition-[clip-path,box-shadow] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[clip-path] \${
        collapsed ? "shadow-none" : "shadow-[16px_0_48px_-12px_rgba(0,0,0,0.75)]"
      } \${isMacDesktop ? "pt-9" : ""}\`}
    >\n`;

src = src.replace(asideRegex, newAsideOpen);

// 2. Close the outer spacer </div> right after </aside>
const closeAsideRegex = /<\/aside>\s*\n(\s*\)\s*;)/;
if (!closeAsideRegex.test(src)) {
  throw new Error("Could not find closing </aside> tag in LiquidGlassSidebar.tsx");
}
src = src.replace(closeAsideRegex, "</aside>\n    </div>\n$1");

// 3. Glide the collapse toggle button smoothly into the 64px rail center when collapsed
const oldToggleBtn =
  'className="absolute right-0 top-0.5 w-10 h-8 flex items-center justify-center rounded-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.08]';
const newToggleBtn =
  'className={`absolute right-0 top-0.5 w-10 h-8 flex items-center justify-center rounded-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? "-translate-x-[256px]" : "translate-x-0"}';

if (src.includes(oldToggleBtn)) {
  src = src.replace(
    new RegExp(oldToggleBtn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '[^"]*"'),
    newToggleBtn + ' transition-colors duration-150 cursor-pointer active:scale-95`}'
  );
  console.log("Updated collapse toggle button to glide with the rail.");
}

// 4. Sync inner label fade/slide to 240ms exponential ease
src = src.replace(
  /transition-\[opacity,transform\] duration-\[\d+ms\] ease-\[cubic-bezier\(0\.22,1,0\.36,1\)\]/g,
  "transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
);

// 5. Sync chevron rotation to 240ms
src = src.replace(
  /transition-transform duration-\[\d+ms\] ease-\[cubic-bezier\(0\.22,1,0\.36,1\)\]/g,
  "transition-transform duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
);

fs.writeFileSync(file, src, "utf8");
console.log("Switched sidebar to a GPU-composited clip-path glide.");
