const fs = require("fs");
const file = "components/views/TodosView.tsx";
let src = fs.readFileSync(file, "utf8");

const oldOuter = `<div className="rounded-2xl border border-white/[0.07] bg-white/[0.015] min-h-[360px] lg:min-h-0 lg:flex-1 overflow-hidden flex flex-col">`;
const newOuter = `<div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto custom-scrollbar lg:pr-2 lg:pb-4">
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.015] min-h-[360px] flex flex-col">`;

const oldInner = `<div className={visibleTodos.length > 0 ? "flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-white/[0.05] pr-1.5 py-1" : "flex-1 flex items-center justify-center"}>`;
const newInner = `<div className={visibleTodos.length > 0 ? "divide-y divide-white/[0.05]" : "flex-1 flex items-center justify-center"}>`;

if (!src.includes(oldOuter)) {
  throw new Error("Could not find outer Task List container in TodosView.tsx");
}
if (!src.includes(oldInner)) {
  throw new Error("Could not find inner Task List container in TodosView.tsx");
}

// Add matching closing </div> right before the right sidebar column comment or next major block
const sidebarAnchor = `      {/* Right Sidebar`;
const idx = src.indexOf(sidebarAnchor);
if (idx === -1) {
  throw new Error("Could not find {/* Right Sidebar anchor in TodosView.tsx");
}

src = src.replace(oldOuter, newOuter).replace(oldInner, newInner);
src = src.replace(`      </div>\n\n      {/* Right Sidebar`, `      </div>\n      </div>\n\n      {/* Right Sidebar`);

fs.writeFileSync(file, src, "utf8");
console.log("Moved scrollbar outside the bordered task list wrapper in components/views/TodosView.tsx.");
