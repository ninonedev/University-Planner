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

export default function AISettingsModal({ isOpen, onClose }: Props) {
  const [config, setConfig] = useState<AISettings>({
    provider: "gemini",
    apiKey: "",
    model: DEFAULT_MODELS.gemini,
    baseUrl: ""
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfig(loadAISettings());
      setSaved(false);
    }
  }, [isOpen]);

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
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div 
        className="w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl shadow-2xl p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)]/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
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
        <div className="grid grid-cols-4 gap-1.5 p-1 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-color)]/60">
          {(["gemini", "openai", "anthropic", "custom"] as AIProvider[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handleProviderChange(p)}
              className={`py-1.5 px-2 rounded-lg text-xs font-medium capitalize transition cursor-pointer ${
                config.provider === p 
                  ? "bg-[var(--bg-card)] text-indigo-400 shadow-sm border border-[var(--border-color)]" 
                  : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
              }`}
            >
              {p === "custom" ? "Custom/Local" : p}
            </button>
          ))}
        </div>

        {/* Inputs */}
        <div className="space-y-3.5 text-xs">
          {config.provider === "custom" && (
            <div>
              <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
                <Server className="w-3.5 h-3.5 text-indigo-400" />
                Base URL (Ollama, Groq, DeepSeek, OpenRouter)
              </label>
              <input
                type="text"
                placeholder="e.g. http://localhost:11434/v1 or https://api.groq.com/openai/v1"
                value={config.baseUrl || ""}
                onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-main)] placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70"
              />
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
              <Key className="w-3.5 h-3.5 text-indigo-400" />
              API Key {config.provider === "custom" ? "(Optional for Local Ollama)" : ""}
            </label>
            <input
              type="password"
              placeholder={config.provider === "gemini" ? "Leaves blank to use default env key" : `Enter your ${config.provider} API key`}
              value={config.apiKey}
              onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-main)] placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70 font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-medium text-[var(--text-muted)] mb-1">
              <Cpu className="w-3.5 h-3.5 text-indigo-400" />
              Model Name
            </label>
            <input
              type="text"
              placeholder={DEFAULT_MODELS[config.provider]}
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl text-[var(--text-main)] placeholder-[var(--text-muted)]/40 focus:outline-none focus:border-indigo-500/70 font-mono text-[11px]"
            />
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
            className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-md transition cursor-pointer"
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
