export type AIProvider = "gemini" | "openai" | "anthropic" | "grok" | "custom";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  savedKeys?: Partial<Record<AIProvider, string>>;
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-3.6-flash",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  grok: "grok-2",
  custom: "deepseek-chat"
};

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  gemini: "Gemini 3.6 Flash",
  openai: "ChatGPT (GPT-4o mini)",
  anthropic: "Claude 3.5 Haiku",
  grok: "xAI Grok 2",
  custom: "Custom / Local"
};

const STORAGE_KEY = "uni_planner_ai_config";

export function loadAISettings(): AISettings {
  if (typeof window === "undefined") {
    return {
      provider: "gemini",
      apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      model: DEFAULT_MODELS.gemini,
      savedKeys: {}
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const provider: AIProvider = parsed.provider || "gemini";
      const savedKeys = parsed.savedKeys || {};
      
      return {
        provider,
        apiKey: parsed.apiKey || savedKeys[provider] || (provider === "gemini" ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || "" : ""),
        model: parsed.model || DEFAULT_MODELS[provider] || DEFAULT_MODELS.gemini,
        baseUrl: parsed.baseUrl || "",
        savedKeys
      };
    }
  } catch (e) {
    console.error("Failed to load AI settings", e);
  }

  return {
    provider: "gemini",
    apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
    model: DEFAULT_MODELS.gemini,
    savedKeys: {}
  };
}

export function saveAISettings(settings: AISettings): void {
  if (typeof window !== "undefined") {
    const existing = loadAISettings();
    const updatedKeys = {
      ...(existing.savedKeys || {}),
      ...(settings.savedKeys || {}),
      [settings.provider]: settings.apiKey
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...settings,
        savedKeys: updatedKeys
      })
    );
  }
}

export async function callUniversalAI(options: {
  prompt: string;
  systemInstruction?: string;
  history?: { role: string; content: string }[];
  jsonMode?: boolean;
}): Promise<string> {
  const { prompt, systemInstruction, history = [], jsonMode = false } = options;
  const config = loadAISettings();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        systemInstruction,
        history,
        provider: config.provider || "gemini",
        apiKey: config.apiKey || "",
        model: config.model || "",
        baseUrl: config.baseUrl || "",
        jsonMode
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data?.error || `AI error (${res.status})`);
    }

    return data.text || "(No response received from tutor)";
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new Error("Request timed out after 30 seconds. Check network or API quota.");
    }
    throw new Error(err.message || "Failed to contact AI service.");
  }
}
