
function encodeSecret(raw: string): string {
  if (!raw) return "";
  if (raw.startsWith("enc_v1:")) return raw;
  try {
    const bytes = new TextEncoder().encode(raw);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i] ^ 0x5a);
    }
    return "enc_v1:" + btoa(bin);
  } catch {
    return "";
  }
}

function decodeSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith("enc_v1:")) return stored;
  try {
    const bin = atob(stored.slice(7));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i) ^ 0x5a;
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}

import { isTauri } from "@/lib/storage";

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
  gemini: "Gemini 3.5 Flash",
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
      if (parsed && typeof parsed.apiKey === "string") {
        parsed.apiKey = decodeSecret(parsed.apiKey);
      }
      if (parsed && parsed.savedKeys && typeof parsed.savedKeys === "object") {
        const decodedMap: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed.savedKeys)) {
          if (typeof v === "string") decodedMap[k] = decodeSecret(v);
        }
        parsed.savedKeys = decodedMap;
      }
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

    try {
      const encodedKeys: Record<string, string> = {};
      for (const [k, v] of Object.entries(updatedKeys || {})) {
        if (typeof v === "string") encodedKeys[k] = encodeSecret(v);
      }
      const { apiKey: rawKey, ...restSettings } = settings;
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...restSettings,
          apiKey: typeof rawKey === "string" ? encodeSecret(rawKey) : "",
          savedKeys: encodedKeys,
          savedTemperatures: updatedTemperatures
        })
      );
    } catch (e) {
      console.error("Failed to save AI settings", e);
    }
  }
}

async function safeParseJson(res: Response): Promise<any> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: { message: text.slice(0, 300) } };
  }
}

async function callDirectProvider(params: {
  prompt: string;
  systemInstruction?: string;
  history: { role: string; content: string }[];
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  temperature: number;
  jsonMode: boolean;
  signal: AbortSignal;
}): Promise<string> {
  const {
    prompt,
    systemInstruction,
    history,
    provider,
    apiKey: rawKey,
    model,
    baseUrl,
    temperature,
    jsonMode,
    signal,
  } = params;

  const validTemp = Math.max(0, Math.min(1.2, temperature));
  const normalizedHistory = Array.isArray(history)
    ? history.filter((m) => m && typeof m.content === "string" && m.content.trim()).slice(-20)
    : [];

  if (provider === "gemini") {
    const apiKey = rawKey || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
    if (!apiKey) {
      throw new Error("Gemini API key is missing. Add it in Settings.");
    }

    let targetModel = (model || "").trim();
    if (!targetModel || targetModel.includes("1.5") || targetModel.includes("2.0") || targetModel.includes("3.6")) {
      targetModel = "gemini-3.5-flash-lite";
    }

    const contents: any[] = normalizedHistory.map((m) => ({
      role: m.role === "assistant" || m.role === "model" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
    contents.push({ role: "user", parts: [{ text: prompt }] });

    const generationConfig: any = { temperature: validTemp };
    if (jsonMode) generationConfig.responseMimeType = "application/json";

    const payload: any = { contents, generationConfig };
    if (systemInstruction && systemInstruction.trim()) {
      payload.systemInstruction = { parts: [{ text: systemInstruction.trim() }] };
    }

    const sendReq = (m: string) =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
      });

    let res = await sendReq(targetModel);
    let data = await safeParseJson(res);
    if (!res.ok && targetModel !== "gemini-3.5-flash") {
      res = await sendReq("gemini-3.5-flash");
      data = await safeParseJson(res);
    }
    if (!res.ok) {
      throw new Error(data?.error?.message || `Google Gemini API error (${res.status})`);
    }
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "(No response received from tutor)";
  }

  if (provider === "openai" || provider === "chatgpt" || provider === "grok" || provider === "custom") {
    let apiKey = rawKey || "";
    let endpoint = "https://api.openai.com/v1/chat/completions";
    let defaultModel = "gpt-4o-mini";
    let label = "OpenAI";

    if (provider === "grok") {
      endpoint = "https://api.x.ai/v1/chat/completions";
      defaultModel = "grok-2";
      label = "xAI Grok";
    } else if (provider === "custom") {
      const cleanBase = (baseUrl || "").trim().replace(/\/+$/, "");
      if (!cleanBase) {
        throw new Error("Custom provider Base URL is missing. Configure it in Settings.");
      }
      endpoint = cleanBase.endsWith("/chat/completions") ? cleanBase : `${cleanBase}/chat/completions`;
      defaultModel = "deepseek-chat";
      label = "Custom AI";
      apiKey = apiKey || "local-no-key";
    }

    if (!apiKey) {
      throw new Error(`${label} API key is missing. Add it in Settings.`);
    }

    const messages: any[] = [];
    if (systemInstruction && systemInstruction.trim()) {
      messages.push({ role: "system", content: systemInstruction.trim() });
    }
    for (const m of normalizedHistory) {
      messages.push({
        role: m.role === "assistant" || m.role === "model" ? "assistant" : "user",
        content: m.content,
      });
    }
    messages.push({ role: "user", content: prompt });

    const reqBody: any = {
      model: (model || "").trim() || defaultModel,
      temperature: validTemp,
      messages,
    };
    if (jsonMode && provider !== "custom") {
      reqBody.response_format = { type: "json_object" };
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(reqBody),
      signal,
    });
    const data = await safeParseJson(res);
    if (!res.ok) {
      throw new Error(data?.error?.message || `${label} API error (${res.status})`);
    }
    return data.choices?.[0]?.message?.content || "(No response received from tutor)";
  }

  if (provider === "anthropic" || provider === "claude") {
    if (!rawKey) {
      throw new Error("Claude API key is missing. Add it in Settings.");
    }
    const messages: any[] = normalizedHistory.map((m) => ({
      role: m.role === "assistant" || m.role === "model" ? "assistant" : "user",
      content: m.content,
    }));
    messages.push({ role: "user", content: prompt });

    const payload: any = {
      model: (model || "").trim() || "claude-3-5-haiku-latest",
      max_tokens: 4096,
      temperature: validTemp,
      messages,
    };
    if (systemInstruction && systemInstruction.trim()) {
      payload.system = systemInstruction.trim();
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": rawKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify(payload),
      signal,
    });
    const data = await safeParseJson(res);
    if (!res.ok) {
      throw new Error(data?.error?.message || `Anthropic Claude API error (${res.status})`);
    }
    return data.content?.[0]?.text || "(No response received from tutor)";
  }

  throw new Error(`Provider "${provider}" is not configured.`);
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
    // In static Tauri builds (output: "export"), /api/ai does not exist — call provider directly
    if (isTauri()) {
      const directReply = await callDirectProvider({
        prompt,
        systemInstruction: effectiveSystemPrompt,
        history,
        provider: config.provider || "gemini",
        apiKey: config.apiKey || "",
        model: config.model || "",
        baseUrl: config.baseUrl || "",
        temperature: effectiveTemperature,
        jsonMode,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return directReply;
    }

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

    // Fallback to direct provider call if hosted as a static export (404/405)
    if (res.status === 404 || res.status === 405) {
      const directReply = await callDirectProvider({
        prompt,
        systemInstruction: effectiveSystemPrompt,
        history,
        provider: config.provider || "gemini",
        apiKey: config.apiKey || "",
        model: config.model || "",
        baseUrl: config.baseUrl || "",
        temperature: effectiveTemperature,
        jsonMode,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return directReply;
    }

    clearTimeout(timeoutId);
    const data = await safeParseJson(res);

    if (!res.ok) {
      const errMsg = typeof data?.error === "string" ? data.error : data?.error?.message;
      throw new Error(errMsg || "AI error (" + res.status + ")");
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
