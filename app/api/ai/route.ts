import { NextRequest, NextResponse } from "next/server";

function extractInteractionText(data: any): string {
  if (!data?.steps || !Array.isArray(data.steps)) return "";
  const modelStep = data.steps.find((s: any) => s.type === "model_output");
  if (!modelStep?.content || !Array.isArray(modelStep.content)) return "";
  return modelStep.content
    .map((c: any) => c.text || "")
    .filter(Boolean)
    .join("");
}

export async function POST(req: NextRequest) {
  try {
    const {
      prompt,
      systemInstruction,
      history = [],
      provider = "gemini",
      apiKey,
      model,
      baseUrl,
      jsonMode = false
    } = await req.json();

    // =============================================================
    // 1. GOOGLE GEMINI (Interactions API + Multi-model cascade)
    // =============================================================
    if (provider === "gemini") {
      const effectiveKey = apiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
      if (!effectiveKey) {
        return NextResponse.json(
          { error: "No Gemini API key found. Add one in settings or .env.local" },
          { status: 400 }
        );
      }

      const requestedModel = (model || "").replace(/^models\//, "").trim();
      const candidateModels = Array.from(
        new Set([
          requestedModel,
          "gemini-3.6-flash",
          "gemini-3.5-flash",
          "gemini-3-flash-preview",
          "gemini-3.1-flash-lite-preview"
        ].filter(Boolean))
      );

      let fullInput = "";
      if (systemInstruction) {
        fullInput += `[System Instruction]\n${systemInstruction}\n\n`;
      }
      if (Array.isArray(history) && history.length > 0) {
        fullInput += "[Previous Conversation]\n";
        history.forEach((h: any) => {
          const roleLabel = h.role === "assistant" || h.role === "model" ? "Assistant" : "User";
          const text = h.content || h.parts || "";
          if (text) fullInput += `${roleLabel}: ${text}\n`;
        });
        fullInput += "\n[Current Request]\n";
      }
      fullInput += prompt;

      let lastError = "";

      for (const targetModel of candidateModels) {
        try {
          const cleanModelName = targetModel.startsWith("models/") ? targetModel : `models/${targetModel}`;
          const url = `https://generativelanguage.googleapis.com/v1beta/interactions?key=${effectiveKey}`;

          const body: any = {
            model: cleanModelName,
            input: fullInput
          };
          if (jsonMode) {
            body.generation_config = { response_mime_type: "application/json" };
          }

          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(12000)
          });

          const data = await res.json().catch(() => null);

          if (res.ok && data?.status === "completed") {
            const text = extractInteractionText(data);
            return NextResponse.json({ text, usedModel: targetModel });
          }

          lastError = data?.error?.message || `${targetModel} returned status ${res.status}`;
        } catch (fetchErr: any) {
          lastError = fetchErr?.message || "Network issue connecting to Gemini";
        }
      }

      return NextResponse.json({ error: lastError || "All Gemini candidates failed." }, { status: 502 });
    }

    // =============================================================
    // 2. ANTHROPIC (Claude)
    // =============================================================
    if (provider === "anthropic") {
      if (!apiKey) {
        return NextResponse.json({ error: "Missing Anthropic API Key in AI Settings." }, { status: 400 });
      }

      const messages: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          messages.push({
            role: h.role === "assistant" || h.role === "model" ? "assistant" : "user",
            content: h.content || h.parts || ""
          });
        });
      }
      messages.push({ role: "user", content: prompt });

      const targetModel = model || "claude-3-5-haiku-latest";
      const payload: any = {
        model: targetModel,
        max_tokens: 4096,
        messages
      };
      if (systemInstruction) {
        payload.system = systemInstruction;
      }

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        return NextResponse.json(
          { error: errJson?.error?.message || `Anthropic error (${res.status})` },
          { status: res.status }
        );
      }

      const data = await res.json();
      const text = data?.content?.[0]?.text || "";
      return NextResponse.json({ text, usedModel: targetModel });
    }

    // =============================================================
    // 3. OPENAI, GROK, & CUSTOM (DeepSeek, Groq, Ollama)
    // =============================================================
    if (provider === "openai" || provider === "grok" || provider === "custom") {
      const isCustom = provider === "custom";
      if (!apiKey && !isCustom) {
        return NextResponse.json(
          { error: `Missing API key for ${provider.toUpperCase()} in AI Settings.` },
          { status: 400 }
        );
      }

      // Route endpoint dynamically based on provider
      let endpoint = "https://api.openai.com/v1/chat/completions";
      let defaultModel = "gpt-4o-mini";

      if (provider === "grok") {
        endpoint = "https://api.x.ai/v1/chat/completions";
        defaultModel = "grok-2";
      } else if (isCustom) {
        endpoint = (baseUrl || "http://localhost:11434/v1").replace(/\/+$/, "") + "/chat/completions";
        defaultModel = "deepseek-chat";
      }

      const messages: any[] = [];
      if (systemInstruction) {
        messages.push({ role: "system", content: systemInstruction });
      }
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          messages.push({
            role: h.role === "assistant" || h.role === "model" ? "assistant" : "user",
            content: h.content || h.parts || ""
          });
        });
      }
      messages.push({ role: "user", content: prompt });

      const targetModel = model || defaultModel;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (apiKey) {
        headers["Authorization"] = `Bearer ${apiKey}`;
      }

      const body: any = {
        model: targetModel,
        messages
      };
      if (jsonMode) {
        body.response_format = { type: "json_object" };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        return NextResponse.json(
          { error: errJson?.error?.message || `${provider} error (${res.status})` },
          { status: res.status }
        );
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      return NextResponse.json({ text, usedModel: targetModel });
    }

    return NextResponse.json({ error: `Unknown provider: ${provider}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Internal server error" }, { status: 500 });
  }
}
