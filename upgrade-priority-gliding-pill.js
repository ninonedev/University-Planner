const fs = require("fs");
let code = fs.readFileSync("components/views/PlannerView.tsx", "utf8");

// 1. Match the exact useGlidingIndicator hook signature used for plannerLayout
const hookMatch = code.match(
  /const\s*\{\s*containerRef:\s*layoutDockRef,\s*rect:\s*layoutPillRect,\s*setItemRef:\s*setLayoutItemRef\s*\}\s*=\s*useGlidingIndicator\([^)]+\);/
);
if (!hookMatch) {
  throw new Error("Could not find useGlidingIndicator hook for layoutDockRef in components/views/PlannerView.tsx");
}

const priorityHookLine = `${hookMatch[0]}\n  const { containerRef: priorityDockRef, rect: priorityPillRect, setItemRef: setPriorityItemRef } = useGlidingIndicator(newPriority);`;
if (!code.includes("priorityDockRef")) {
  code = code.replace(hookMatch[0], priorityHookLine);
}

// 2. Replace the 3 static priority buttons with the gliding color-morphing capsule
const oldPriorityDock = `          <div className="flex items-center p-1 rounded-2xl bg-black/40 border border-white/10">
            {(["low", "medium", "high"] as Priority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setNewPriority(p)}
                className={\`px-2.5 py-1 rounded-xl text-[11px] font-semibold uppercase tracking-wider transition-all cursor-pointer \${
                  newPriority === p
                    ? p === "high"
                      ? "bg-rose-500/30 text-rose-300 border border-rose-500/50"
                      : p === "medium"
                      ? "bg-amber-500/30 text-amber-300 border border-amber-500/50"
                      : "bg-emerald-500/30 text-emerald-300 border border-emerald-500/50"
                    : "text-zinc-500 hover:text-zinc-300"
                }\`}
              >
                {p}
              </button>
            ))}
          </div>`;

const newPriorityDock = `          <div
            ref={priorityDockRef as React.RefObject<HTMLDivElement>}
            className="relative flex items-center p-1 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md"
          >
            {priorityPillRect.ready && (
              <div
                aria-hidden="true"
                style={{
                  transform: \`translate3d(\${priorityPillRect.left}px, \${priorityPillRect.top}px, 0)\`,
                  width: \`\${priorityPillRect.width}px\`,
                  height: \`\${priorityPillRect.height}px\`,
                  transition:
                    "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 260ms ease, border-color 260ms ease, box-shadow 260ms ease",
                }}
                className={\`pointer-events-none absolute top-0 left-0 rounded-xl border z-0 will-change-transform \${
                  newPriority === "high"
                    ? "bg-rose-500/30 border-rose-500/50 shadow-[0_0_14px_rgba(244,63,94,0.28)]"
                    : newPriority === "medium"
                    ? "bg-amber-500/30 border-amber-500/50 shadow-[0_0_14px_rgba(245,158,11,0.25)]"
                    : "bg-emerald-500/30 border-emerald-500/50 shadow-[0_0_14px_rgba(16,185,129,0.25)]"
                }\`}
              />
            )}
            {(["low", "medium", "high"] as Priority[]).map((p) => (
              <button
                ref={setPriorityItemRef(p)}
                key={p}
                type="button"
                onClick={() => setNewPriority(p)}
                className={\`relative z-10 px-2.5 py-1 rounded-xl text-[11px] font-semibold uppercase tracking-wider transition-colors duration-200 cursor-pointer \${
                  newPriority === p
                    ? p === "high"
                      ? "text-rose-200"
                      : p === "medium"
                      ? "text-amber-200"
                      : "text-emerald-200"
                    : "text-zinc-500 hover:text-zinc-300"
                }\`}
              >
                {p}
              </button>
            ))}
          </div>`;

if (!code.includes(oldPriorityDock)) {
  throw new Error("Could not find priority button dock in components/views/PlannerView.tsx");
}

code = code.replace(oldPriorityDock, newPriorityDock);
fs.writeFileSync("components/views/PlannerView.tsx", code);
console.log("Upgraded priority selector to a gliding color-morphing Liquid Glass capsule.");
