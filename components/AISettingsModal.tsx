"use client";

import { useState, useEffect } from "react";
import { X, Bot, Key, Server, Cpu, Check } from "lucide-react";
import { 
  loadAISettings, 
  saveAISettings, 
  AIProvider, 
  AISettings, 
  DEFAULT_MODELS 
} from "@/lib/aiService";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const PROVIDER_OPTIONS: { id: AIProvider; label: string }[] = [
  { id: "gemini", label: "Gemini" },
  { id: "openai", label: "ChatGPT" },
  { id: "anthropic", label: "Claude" },
  { id: "grok", label: "Grok" },
  { id: "custom", label: "Custom" },
];

export default function AISettingsModal({ isOpen, onClose }: Props) {
  const [config, setConfig] = useState<AISettings>({
    provider: "gemini",
    apiKey: "",
    model: DEFAULT_MODELS.gemini,
    baseUrl: ""
  });
  const [saved, setSaved] = useState(false);
  const [dateFormat, setDateFormat] = useState<"eu" | "us">("eu");

  useEffect(() => {
    try {
      const df = localStorage.getItem("uni_planner_date_format");
      if (df === "us" || df === "eu") setDateFormat(df);
    } catch (e) {}
    if (isOpen) {
      setConfig(loadAISettings());
      setSaved(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleModalEscapeCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleModalEscapeCapture, true);
    return () => window.removeEventListener("keydown", handleModalEscapeCapture, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleProviderChange = (provider: AIProvider) => {
    setConfig((prev) => ({
      ...prev,
      provider,
      model: DEFAULT_MODELS[provider] || "",
      baseUrl: provider === "custom" ? (prev.baseUrl || "http://localhost:11434/v1") : ""
    }));
  };

  const handleSave = () => {
    saveAISettings(config);
    try {
      localStorage.setItem("uni_planner_date_format", dateFormat);
      window.dispatchEvent(new CustomEvent("uni_planner_date_format_change", { detail: dateFormat }));
    } catch (e) {}
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 600);
  };

  const getApiKeyPlaceholder = () => {
    switch (config.provider) {
      case "gemini":
        return "Leave blank to use default server key";
      case "openai":
        return "sk-... (OpenAI API key)";
      case "anthropic":
        return "sk-ant-... (Anthropic API key)";
      case "grok":
        return "xai-... (xAI Grok API key)";
      case "custom":
        return "Optional for local Ollama / Required for DeepSeek/Groq";
      default:
        return "Enter API key";
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-150">
      <div 
        className="w-full max-w-md apple-liquid-panel bg-[#0d1017]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] p-6 space-y-5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)]/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-zinc-300">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-main)]">AI Model Provider</h2>
              <p className="text-[11px] text-[var(--text-muted)]">Choose which engine powers your AI Tutor & study tools</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-lg hover:bg-[var(--bg-surface)] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider Tabs */}
        <div className="apple-liquid-glass grid grid-cols-5 gap-1 p-1 rounded-2xl border border-white/10 shadow-inner">
          {PROVIDER_OPTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleProviderChange(id)}
              className={`py-1.5 px-1.5 rounded-lg text-xs font-medium transition cursor-pointer text-center ${
                config.provider === id 
                  ? "apple-liquid-glass-active text-white font-semibold shadow-md"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Inputs */}
        <div className="space-y-3.5 text-xs">
          {config.provider === "custom" && (
            <div>
              <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
                <Server className="w-3.5 h-3.5 text-zinc-300" />
                Base URL (Ollama, Groq, DeepSeek, OpenRouter)
              </label>
              <input
                type="text"
                placeholder="e.g. http://localhost:11434/v1 or https://api.groq.com/openai/v1"
                value={config.baseUrl || ""}
                onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                className="w-full px-3 py-2 apple-liquid-pill rounded-2xl text-white placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70"
              />
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
              <Key className="w-3.5 h-3.5 text-zinc-300" />
              API Key {config.provider === "custom" ? "(Optional for Local Ollama)" : ""}
            </label>
            <input
              type="password"
              placeholder={getApiKeyPlaceholder()}
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              className="w-full px-3 py-2 apple-liquid-pill rounded-2xl text-white placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70 tabular-nums text-[11px]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
              <Cpu className="w-3.5 h-3.5 text-zinc-300" />
              Model Name
            </label>
            <input
              type="text"
              placeholder={DEFAULT_MODELS[config.provider]}
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="w-full px-3 py-2 apple-liquid-pill rounded-2xl text-white placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70 tabular-nums text-[11px]"
            />
          </div>
        </div>
        {/* Date Format Setting */}
        <div className="pt-2 border-t border-[var(--border-color)]/40 text-xs">
          <div className="font-medium text-[var(--text-muted)] mb-1.5">Date Format</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: "eu", label: "European", sample: "DD/MM/YYYY" },
                { id: "us", label: "American", sample: "MM/DD/YYYY" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateFormat(opt.id)}
                className={`px-3 py-2 rounded-2xl border text-left transition cursor-pointer ${
                  dateFormat === opt.id
                    ? "bg-white/[0.10] border-sky-400/50 text-white"
                    : "apple-liquid-pill text-zinc-400 hover:text-white"
                }`}
              >
                <div className="font-semibold text-[11px]">{opt.label}</div>
                <div className="text-[10px] text-zinc-400 tabular-nums">{opt.sample}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Action Button */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-color)]/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-white hover:bg-zinc-100 text-zinc-950 font-semibold text-xs font-semibold rounded-xl shadow-md transition cursor-pointer"
          >
            {saved ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Saved!</span>
              </>
            ) : (
              <span>Save Settings</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
