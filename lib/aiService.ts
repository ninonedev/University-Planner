export type AIProvider = "gemini" | "openai" | "anthropic" | "grok" | "custom" | "chatgpt" | "claude";

export type AIPersonaKey = "socratic" | "professor" | "summarizer" | "custom";

export interface AIPersonaPreset {
  label: string;
  description: string;
  prompt: string;
}

export const AI_PERSONAS: Record<AIPersonaKey, AIPersonaPreset> = {
  socratic: {
    label: "Socratic Questioner",
    description: "Guides through thoughtful questions rather than direct answers.",
    prompt: "You are a Socratic academic tutor. Guide the student to uncover answers themselves by asking probing, clarifying questions based on their study material. Never give the complete answer outright without first testing their intuition."
  },
  professor: {
    label: "Rigorous Professor",
    description: "Deep, technically precise explanations with critical feedback.",
    prompt: "You are a rigorous university professor. Provide mathematically and conceptually precise explanations. Challenge faulty reasoning, point out edge cases, and encourage deep theoretical comprehension."
  },
  summarizer: {
    label: "Concise Summarizer",
    description: "Bullet points, quick breakdowns, and zero unnecessary fluff.",
    prompt: "You are an executive academic summarizer. Focus strictly on key definitions, core concepts, formulas, and actionable takeaways using bullet points. Avoid filler text."
  },
  custom: {
    label: "Custom Prompt",
    description: "Specify your own system prompt behavior.",
    prompt: ""
  }
};

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  savedKeys?: Partial<Record<AIProvider, string>>;
  savedTemperatures?: Partial<Record<AIProvider, number>>;
  persona?: AIPersonaKey;
  customSystemPrompt?: string;
  temperature?: number;
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  gemini: "gemini-3.5-flash-lite",
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  chatgpt: "gpt-4o-mini",
  claude: "claude-3-5-haiku-latest",
  grok: "grok-2",
  custom: "deepseek-chat"
};

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  gemini: "Gemini 3.6 Flash",
  openai: "ChatGPT (GPT-4o mini)",
  anthropic: "Claude 3.5 Haiku",
  chatgpt: "ChatGPT (GPT-4o mini)",
  claude: "Claude 3.5 Haiku",
  grok: "xAI Grok 2",
  custom: "Custom / Local"
};

const STORAGE_KEY = "uni_planner_ai_config";

export function loadAISettings(): AISettings {
  const fallback: AISettings = {
    provider: "gemini",
    apiKey: typeof window !== "undefined" ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || "" : "",
    model: DEFAULT_MODELS.gemini,
    savedKeys: {},
    savedTemperatures: {},
    persona: "socratic",
    customSystemPrompt: "",
    temperature: 0.7
  };

  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const provider: AIProvider = parsed.provider || "gemini";
      const savedKeys = parsed.savedKeys || {};
      const savedTemperatures = parsed.savedTemperatures || {};
      
      return {
        provider,
        apiKey: parsed.apiKey || savedKeys[provider] || (provider === "gemini" ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || "" : ""),
        model: parsed.model || DEFAULT_MODELS[provider] || DEFAULT_MODELS.gemini,
        baseUrl: parsed.baseUrl || "",
        savedKeys,
        savedTemperatures,
        persona: parsed.persona || "socratic",
        customSystemPrompt: parsed.customSystemPrompt || "",
        temperature: typeof parsed.temperature === "number" ? parsed.temperature : 0.7
      };
    }
  } catch (e) {
    console.error("Failed to load AI settings", e);
  }

  return fallback;
}

export function saveAISettings(settings: AISettings): void {
  if (typeof window !== "undefined") {
    const existing = loadAISettings();
    const updatedKeys = {
      ...(existing.savedKeys || {}),
      ...(settings.savedKeys || {}),
      [settings.provider]: settings.apiKey
    };
    const updatedTemperatures = {
      ...(existing.savedTemperatures || {}),
      ...(settings.savedTemperatures || {}),
      ...(typeof settings.temperature === "number" ? { [settings.provider]: settings.temperature } : {})
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...settings,
        savedKeys: updatedKeys,
        savedTemperatures: updatedTemperatures
      })
    );
  }
}

export async function callUniversalAI(options: {
  prompt: string;
  systemInstruction?: string;
  history?: { role: string; content: string }[];
  jsonMode?: boolean;
  temperatureOverride?: number;
}): Promise<string> {
  const { prompt, systemInstruction, history = [], jsonMode = false, temperatureOverride } = options;
  const config = loadAISettings();

  let effectiveSystemPrompt = systemInstruction;
  const personaKey = config.persona || "socratic";
  if (!effectiveSystemPrompt) {
    if (personaKey === "custom" && config.customSystemPrompt?.trim()) {
      effectiveSystemPrompt = config.customSystemPrompt.trim();
    } else if (AI_PERSONAS[personaKey]?.prompt) {
      effectiveSystemPrompt = AI_PERSONAS[personaKey].prompt;
    }
  }

  const effectiveTemperature = typeof temperatureOverride === "number"
    ? temperatureOverride
    : (typeof config.temperature === "number" ? config.temperature : 0.7);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        systemInstruction: effectiveSystemPrompt,
        history,
        provider: config.provider || "gemini",
        apiKey: config.apiKey || "",
        model: config.model || "",
        baseUrl: config.baseUrl || "",
        temperature: effectiveTemperature,
        jsonMode
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data?.error || "AI error (" + res.status + ")");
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
