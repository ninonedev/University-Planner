export type AIProvider = "gemini" | "openai" | "anthropic" | "custom";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string; // For Ollama (http://localhost:11434/v1), Groq, DeepSeek, OpenRouter
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-flash-latest",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-sonnet-20241022",
  custom: "deepseek-chat"
};

const STORAGE_KEY = "uni_planner_ai_config";

export function loadAISettings(): AISettings {
  if (typeof window === "undefined") {
    return {
      provider: "gemini",
      apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
      model: DEFAULT_MODELS.gemini
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        provider: parsed.provider || "gemini",
        apiKey: parsed.apiKey || (parsed.provider === "gemini" ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || "" : ""),
        model: parsed.model || DEFAULT_MODELS[parsed.provider as AIProvider] || DEFAULT_MODELS.gemini,
        baseUrl: parsed.baseUrl || ""
      };
    }
  } catch (e) {
    console.error("Failed to load AI settings", e);
  }

  return {
    provider: "gemini",
    apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY || "",
    model: DEFAULT_MODELS.gemini
  };
}

export function saveAISettings(settings: AISettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn("Storage quota exceeded writing AI config", e);
  }
}

export interface ChatHistoryItem {
  role: "user" | "model" | "assistant";
  parts?: string;
  content?: string;
}

export interface UniversalAIParams {
  prompt: string;
  systemInstruction?: string;
  history?: ChatHistoryItem[];
  jsonMode?: boolean;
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
  const timeoutId = setTimeout(() => controller.abort(), 35000);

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
      throw new Error("Request timed out after 35 seconds. Check network or API quota.");
    }
    throw new Error(err.message || "Failed to contact AI service.");
  }
}
