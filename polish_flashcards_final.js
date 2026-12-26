const fs = require("fs");
const file = "components/FlashcardsWorkspace.tsx";
let src = fs.readFileSync(file, "utf8");

function replaceExact(name, from, to) {
  if (!src.includes(from)) {
    throw new Error(`Could not find anchor for: ${name}`);
  }
  src = src.replace(from, to);
}

// 1. Normalize "general" -> "General" in By Course breakdown
replaceExact(
  "Normalize General course key",
  `      const courseKey = deck.course?.trim() || "General";`,
  `      const rawCourse = deck.course?.trim();
      const courseKey = !rawCourse || rawCourse.toLowerCase() === "general" ? "General" : rawCourse;`
);

// 2. Match Search input to apple-liquid-glass
replaceExact(
  "Search input Liquid Glass",
  `className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.07] focus:border-sky-400/40 text-xs text-white placeholder-zinc-500 outline-none transition-colors select-text"`,
  `className="w-full pl-8 pr-3 py-1.5 rounded-xl apple-liquid-glass focus:border-sky-400/40 text-xs text-white placeholder-zinc-500 outline-none transition-colors select-text"`
);

// 3. Remove fake 4% sliver when mastery is 0%
replaceExact(
  "Mastery bar 0% width",
  `width: \`\${cardCount > 0 ? Math.max(4, deckMasteryPct) : 0}%\`,`,
  `width: \`\${deckMasteryPct}%\`,`
);

// 4. Clarify Overview Review button count when multiple decks have due cards
replaceExact(
  "Overview Review Due label",
  `                <span>Review Due ({nextDueDeck.dueCount})</span>`,
  `                <span>
                  {nextDueDeck.dueCount !== totalDue
                    ? \`Review Next (\${nextDueDeck.dueCount} of \${totalDue})\`
                    : \`Review Due (\${nextDueDeck.dueCount})\`}
                </span>`
);

fs.writeFileSync(file, src, "utf8");
console.log("Applied all 4 polish fixes to components/FlashcardsWorkspace.tsx.");
