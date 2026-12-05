const fs = require("fs");

let page = fs.readFileSync("app/page.tsx", "utf8");

// 1. Add todayRecallCount state backed by localStorage ("uni_planner_daily_recall") right after isFlipped
if (!page.includes("todayRecallCount")) {
  const targetStateAnchor = "const [isFlipped, setIsFlipped] = useState(false);";
  const recallStateBlock = `const [isFlipped, setIsFlipped] = useState(false);
  const [todayRecallCount, setTodayRecallCount] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    try {
      const todayKey = toLocalDateKey(new Date());
      const raw = localStorage.getItem("uni_planner_daily_recall");
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      return Number(parsed?.[todayKey] || 0);
    } catch {
      return 0;
    }
  });`;

  if (!page.includes(targetStateAnchor)) {
    throw new Error("Could not find isFlipped state in app/page.tsx");
  }
  page = page.replace(targetStateAnchor, recallStateBlock);
}

// 2. Increment todayRecallCount & persist to localStorage inside handleGradeCard
if (!page.includes("setTodayRecallCount")) {
  const gradeAnchor = `setActiveReviewDeck(updatedDeck);
    setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));`;

  const gradeUpdated = `setActiveReviewDeck(updatedDeck);
    setDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));

    setTodayRecallCount((prev) => {
      const next = prev + 1;
      try {
        const todayKey = toLocalDateKey(new Date());
        const raw = localStorage.getItem("uni_planner_daily_recall");
        const map = raw ? JSON.parse(raw) : {};
        map[todayKey] = next;
        localStorage.setItem("uni_planner_daily_recall", JSON.stringify(map));
      } catch {}
      return next;
    });`;

  if (!page.includes(gradeAnchor)) {
    throw new Error("Could not find handleGradeCard state update in app/page.tsx");
  }
  page = page.replace(gradeAnchor, gradeUpdated);
}

// 3. Pass todayRecallCount into computeDailyExecution using a whitespace-resilient regex
const execRegex = /(return\s+computeDailyExecution\(\s*todayFocusMins\s*,\s*)0(\s*,\s*completedTodos\s*\+\s*completedTopics\s*,\s*cal\s*\);\s*\}\s*,\s*\[\s*studySessions\s*,)/;

if (!execRegex.test(page)) {
  throw new Error("Could not match computeDailyExecution block in app/page.tsx");
}

page = page.replace(execRegex, "$1todayRecallCount$2 todayRecallCount,");

fs.writeFileSync("app/page.tsx", page, "utf8");
console.log("Successfully wired todayRecallCount into DailyExecutionRing.");
