import React, { useEffect, useState } from "react";
import { GraduationCap, Sparkles } from "lucide-react";

interface WelcomeOverlayProps {
  loaded: boolean;
  onFinished?: () => void;
}

export function WelcomeOverlay({ loaded, onFinished }: WelcomeOverlayProps) {
  const [shouldRender, setShouldRender] = useState(true);
  const [isFadingOut, setIsFadingOut] = useState(false);

  // Time-based polite greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  useEffect(() => {
    if (loaded) {
      // Hold screen long enough to be appreciated, then smoothly dissolve
      const timer = setTimeout(() => {
        setIsFadingOut(true);
        const unmountTimer = setTimeout(() => {
          setShouldRender(false);
          onFinished?.();
        }, 800); // matches duration-800 fade
        return () => clearTimeout(unmountTimer);
      }, 2000);

      return () => clearTimeout(timer);
    }
  }, [loaded, onFinished]);

  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-100 flex flex-col items-center justify-center bg-[var(--bg-main,#0E0E10)] select-none pointer-events-auto transition-opacity duration-800 ease-in-out ${
        isFadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Subtle radial ambient glow */}
      <div className="absolute w-96 h-96 rounded-full bg-blue-500/5 blur-3xl pointer-events-none -translate-y-6" />

      <div className="relative flex flex-col items-center text-center space-y-4 px-6 animate-in fade-in zoom-in-95 duration-500">
        {/* Minimalist icon mark */}
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-card,#18181B)] border border-[var(--border-color,#27272A)] flex items-center justify-center shadow-xl shadow-black/20">
          <GraduationCap className="w-7 h-7 text-blue-400 stroke-[1.75]" />
        </div>

        {/* Dynamic greeting and subtle brand */}
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest font-mono text-[var(--text-muted,#71717A)]">
            {getGreeting()}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-main,#FAFAFA)]">
            UniPlanner
          </h1>
        </div>

        {/* Minimalist loading indicator line */}
        <div className="w-32 h-0.5 bg-[var(--border-color,#27272A)] rounded-full overflow-hidden mt-3">
          <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse w-full" />
        </div>
      </div>
    </div>
  );
}
