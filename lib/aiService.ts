export type AIProvider = "gemini" | "openai" | "anthropic" | "custom";

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string; // For Ollama (http://localhost:11434/v1), Groq, DeepSeek, OpenRouter
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-3.8-flash",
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

export async function callUniversalAI(params: UniversalAIParams): Promise<string> {
  const { prompt, systemInstruction = "", history = [], jsonMode = false } = params;
  const config = loadAISettings();

  if (typeof navigator !== "undefined" && !navigator.onLine && config.provider !== "custom") {
    throw new Error("Offline: Connect to Wi-Fi to use AI features.");
  }

  const effectiveKey = config.apiKey || (config.provider === "gemini" ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || "" : "");
  if (!effectiveKey && config.provider !== "custom") {
    throw new Error(`Missing API Key for ${config.provider.toUpperCase()}. Please configure it in AI Settings.`);
  }

  // Route 1: Google Gemini (REST API)
  if (config.provider === "gemini") {
    const targetModel = config.model || "gemini-3.8-flash";
    const cleanModel = targetModel.replace(/^models\//, "");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${effectiveKey}`;
    
    const contents: any[] = [];
    history.forEach((h) => {
      contents.push({
        role: h.role === "assistant" || h.role === "model" ? "model" : "user",
        parts: [{ text: h.content || h.parts || "" }]
      });
    });

    contents.push({
      role: "user",
      parts: [{ text: prompt }]
    });

    const body: any = { contents };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    if (jsonMode) {
      body.generationConfig = { responseMimeType: "application/json" };
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const errMsg = errJson?.error?.message || `HTTP ${res.status} ${res.statusText}`;
        console.error("Gemini API Error details:", errJson);
        throw new Error(errMsg);
      }

      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } catch (err: any) {
      console.error("Gemini fetch failed:", err);
      throw new Error(err.message || "Failed to reach Gemini API.");
    }
  }

  // Route 2: OpenAI and Custom (Ollama, Groq, DeepSeek, OpenRouter)
  if (config.provider === "openai" || config.provider === "custom") {
    const baseUrl = config.provider === "custom" && config.baseUrl 
      ? config.baseUrl.replace(/\/+$/, "")
      : "https://api.openai.com/v1";

    const messages: any[] = [];
    if (systemInstruction) {
      messages.push({ role: "system", content: systemInstruction });
    }
    history.forEach((h) => {
      messages.push({
        role: h.role === "model" ? "assistant" : h.role,
        content: h.content || h.parts || ""
      });
    });
    messages.push({ role: "user", content: prompt });

    const body: any = {
      model: config.model || (config.provider === "openai" ? "gpt-4o-mini" : "default"),
      messages,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {})
    };

    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };
    if (effectiveKey) {
      headers["Authorization"] = `Bearer ${effectiveKey}`;
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `${config.provider} API error (${res.status})`);
    }

    const data = await res.json();
    return data?.choices?.[0]?.message?.content || "";
  }

  // Route 3: Anthropic Claude
  if (config.provider === "anthropic") {
    const messages: any[] = [];
    history.forEach((h) => {
      messages.push({
        role: h.role === "model" ? "assistant" : "user",
        content: h.content || h.parts || ""
      });
    });
    messages.push({ role: "user", content: prompt });

    const body: any = {
      model: config.model || "claude-3-5-sonnet-20241022",
      max_tokens: 4096,
      messages
    };
    if (systemInstruction) {
      body.system = systemInstruction;
    }

    const headers: Record<string, string> = {
      "x-api-key": effectiveKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      "dangerously-allow-browser": "true"
    };

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Anthropic API error (${res.status})`);
    }

    const data = await res.json();
    return data?.content?.[0]?.text || "";
  }

  throw new Error(`Unsupported AI provider: ${config.provider}`);
}
