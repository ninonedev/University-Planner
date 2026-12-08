import { useEffect, useState } from "react";

export function useIsWindows(): boolean {
  const [isWin, setIsWin] = useState(false);
  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setIsWin(/Win/i.test(navigator.platform || navigator.userAgent));
    }
  }, []);
  return isWin;
}

export function formatShortcut(macShortcut: string, isWin: boolean): string {
  if (!isWin) return macShortcut;
  return macShortcut.replace(/⌘\s*/g, "Ctrl+");
}
