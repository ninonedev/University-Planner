import { NextRequest, NextResponse } from "next/server";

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

    // -------------------------------------------------------------
    // 1. GOOGLE GEMINI
    // -------------------------------------------------------------
    if (provider === "gemini") {
      const effectiveKey = apiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
      if (!effectiveKey) {
        return NextResponse.json(
          { error: "No Gemini API key found. Add one in AI Settings or .env.local" },
          { status: 400 }
        );
      }

      const requestedModel = (model || "").replace(/^models\//, "").trim();
      const candidateModels = Array.from(
        new Set([requestedModel, "gemini-2.0-flash", "gemini-1.5-flash", "gemini-3.8-flash"].filter(Boolean))
      );

      const contents: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          contents.push({
            role: h.role === "assistant" || h.role === "model" ? "model" : "user",
            parts: [{ text: h.content || h.parts || "" }]
          });
        });
      }
      contents.push({ role: "user", parts: [{ text: prompt }] });

      const body: any = { contents };
      if (systemInstruction) {
        body.systemInstruction = { parts: [{ text: systemInstruction }] };
      }
      if (jsonMode) {
        body.generationConfig = { responseMimeType: "application/json" };
      }

      let lastError = "";
      for (const targetModel of candidateModels) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${effectiveKey}`;
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });

          if (res.ok) {
            const data = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
            return NextResponse.json({ text, usedModel: targetModel });
          }

          const errJson = await res.json().catch(() => null);
          lastError = errJson?.error?.message || `${targetModel} returned ${res.status}`;
        } catch (fetchErr: any) {
          lastError = fetchErr?.message || "Network issue connecting to Gemini";
        }
      }
      return NextResponse.json({ error: lastError || "Failed to reach Gemini." }, { status: 502 });
    }

    // -------------------------------------------------------------
    // 2. ANTHROPIC (Claude)
    // -------------------------------------------------------------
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
        body: JSON.stringify(payload)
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

    // -------------------------------------------------------------
    // 3. OPENAI & CUSTOM (DeepSeek, Groq, Ollama, OpenRouter)
    // -------------------------------------------------------------
    if (provider === "openai" || provider === "custom") {
      const isCustom = provider === "custom";
      if (!apiKey && !isCustom) {
        return NextResponse.json({ error: "Missing OpenAI API Key in AI Settings." }, { status: 400 });
      }

      let endpoint = "https://api.openai.com/v1/chat/completions";
      if (isCustom && baseUrl) {
        endpoint = baseUrl.replace(/\/+$/, "") + "/chat/completions";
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

      const targetModel = model || (isCustom ? "deepseek-chat" : "gpt-4o-mini");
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
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        return NextResponse.json(
          { error: errJson?.error?.message || `Provider error (${res.status})` },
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
