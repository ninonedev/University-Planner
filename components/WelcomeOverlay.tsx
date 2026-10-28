  // Compute schedule briefing (Robust date comparison)
  const getTodayBriefing = () => {
    if (!classes || classes.length === 0) {
      if (tasksCount > 0) return `${tasksCount} task${tasksCount === 1 ? "" : "s"} due`;
      return "No classes scheduled • Enjoy your time!";
    }

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;

    // Filter classes matching today
    const todayClasses = classes
      .filter((c) => c.dateStr === todayStr)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    // Current minutes since midnight (e.g. 00:05 is 5)
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const upcomingToday = todayClasses.filter((c) => c.startMinutes >= currentMins);

    if (upcomingToday.length > 0) {
      const nextClass = upcomingToday[0];
      const rawName = nextClass.course || nextClass.title || "Class";
      const cleanName = rawName.length > 26 ? rawName.slice(0, 24) + "…" : rawName;
      return `Today: ${todayClasses.length} class${todayClasses.length === 1 ? "" : "es"} • Next: ${cleanName} at ${nextClass.startTime}`;
    }

    if (todayClasses.length > 0) {
      return `All ${todayClasses.length} class${todayClasses.length === 1 ? "" : "es"} finished for today`;
    }

    // If no classes today, check tomorrow
    const tomorrowClasses = classes
      .filter((c) => c.dateStr === tomorrowStr)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    if (tomorrowClasses.length > 0) {
      const firstTomorrow = tomorrowClasses[0];
      const rawName = firstTomorrow.course || firstTomorrow.title || "Class";
      const cleanName = rawName.length > 26 ? rawName.slice(0, 24) + "…" : rawName;
      return `Tomorrow: ${tomorrowClasses.length} class${tomorrowClasses.length === 1 ? "" : "es"} • First at ${firstTomorrow.startTime} (${cleanName})`;
    }

    if (tasksCount > 0) {
      return `No classes scheduled • ${tasksCount} task${tasksCount === 1 ? "" : "s"} due`;
    }

    return "No classes scheduled today • Enjoy your day!";
  };

  // Instant dismiss function (via Esc or clicking anywhere)
  const dismiss = useCallback(() => {
    if (isFadingOut) return;
    setIsFadingOut(true);
    setTimeout(() => {
      setShouldRender(false);
      onFinished?.();
    }, 400);
  }, [isFadingOut, onFinished]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dismiss]);

  useEffect(() => {
    if (loaded) {
      const timer = setTimeout(() => {
        dismiss();
      }, 4000); // comfortable window to glance at schedule briefing
      return () => clearTimeout(timer);
    }
  }, [loaded, dismiss]);

  if (!shouldRender) return null;

  return (
    <div
      onClick={dismiss}
      title="Click or press Esc to dismiss"
      className={`fixed inset-0 z-100 flex flex-col items-center justify-between py-12 px-6 bg-[var(--bg-main,#0E0E10)] select-none cursor-pointer transition-opacity duration-700 ease-in-out ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle ambient radial glow */}
      <div className="absolute top-1/3 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl pointer-events-none -translate-y-1/2" />

      {/* Top Bar: KW Badge & Date */}
      <div className="relative flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-[11px] font-mono text-[var(--text-muted,#A1A1AA)] animate-in fade-in duration-500">
        <span className="font-bold text-blue-400">KW {getCalendarWeek()}</span>
        <span>•</span>
        <span suppressHydrationWarning>{new Date().toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>

      {/* Center Hero: Icon, Personalized Greeting, and Today's Schedule Snapshot */}
      <div className="relative flex flex-col items-center text-center space-y-4 max-w-sm animate-in fade-in zoom-in-95 duration-500">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] flex items-center justify-center shadow-xl shadow-black/20">
          <GraduationCap className="w-7 h-7 text-blue-400 stroke-[1.75]" />
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest font-mono text-[var(--text-muted,#71717A)]">
            {getGreeting()}
            {userName ? `, ${userName}` : ""}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main,#FAFAFA)]">
            UniPlanner
          </h1>
        </div>

        {/* Quick Briefing Pill */}
        <div className="px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface,#141416)] border border-[var(--border-color,#27272A)] text-xs text-[var(--text-muted,#A1A1AA)] text-center shadow-sm">
          {getTodayBriefing()}
        </div>

        {/* Minimal loading bar */}
        <div className="w-28 h-0.5 bg-[var(--border-color,#27272A)] rounded-full overflow-hidden mt-2">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse w-full" />
        </div>
      </div>

      {/* Subtle Skip Hint at Bottom */}
      <div className="relative text-[10px] font-mono text-[var(--text-muted,#71717A)] opacity-60 tracking-wider">
        Press <kbd className="px-1 py-0.5 rounded bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] text-[9px]">Esc</kbd> or click anywhere to skip
      </div>
    </div>
  );
}
