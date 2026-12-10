import { NextResponse } from "next/server";

async function safeParseJson(res: Response): Promise<any> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: { message: text.slice(0, 300) } };
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      prompt,
      systemInstruction,
      history = [],
      temperature,
      apiKey: clientApiKey,
      model,
      baseUrl,
      jsonMode = false,
      provider = "gemini",
    } = body;

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    const validTemp =
      typeof temperature === "number" && !isNaN(temperature)
        ? Math.max(0, Math.min(1.2, temperature))
        : 0.7;

    const normalizedHistory = Array.isArray(history)
      ? history
          .filter((m: any) => m && typeof m.content === "string" && m.content.trim())
          .slice(-20)
      : [];

    // 1. GOOGLE GEMINI ROUTE
    if (provider === "gemini") {
      const apiKey =
        clientApiKey ||
        process.env.GEMINI_API_KEY ||
        process.env.NEXT_PUBLIC_GEMINI_API_KEY;

      if (!apiKey) {
        return NextResponse.json(
          { error: "Gemini API key is missing. Add it in Settings." },
          { status: 400 }
        );
      }

      let targetModel = (model || "").trim();
      if (
        !targetModel ||
        targetModel.includes("1.5") ||
        targetModel.includes("2.0") ||
        targetModel.includes("3.6")
      ) {
        targetModel = "gemini-3.5-flash-lite";
      }

      const contents: any[] = normalizedHistory.map((m: any) => ({
        role: m.role === "assistant" || m.role === "model" ? "model" : "user",
        parts: [{ text: m.content }],
      }));
      contents.push({
        role: "user",
        parts: [{ text: prompt }],
      });

      const generationConfig: any = {
        temperature: validTemp,
      };
      if (jsonMode) {
        generationConfig.responseMimeType = "application/json";
      }

      const payload: any = {
        contents,
        generationConfig,
      };

      if (systemInstruction && systemInstruction.trim()) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction.trim() }],
        };
      }

      const sendGeminiRequest = async (m: string) => {
        if (!/^[a-zA-Z0-9._:-]+$/.test(m)) {
          throw new Error("Invalid Gemini model identifier.");
        }
        const geminiUrl = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`);
        geminiUrl.searchParams.set("key", apiKey);
        const url = geminiUrl.toString();
        return fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      };

      let response = await sendGeminiRequest(targetModel);
      let data = await safeParseJson(response);

      if (!response.ok && targetModel !== "gemini-3.5-flash") {
        response = await sendGeminiRequest("gemini-3.5-flash");
        data = await safeParseJson(response);
      }

      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || `Google Gemini API error (${response.status})` },
          { status: response.status }
        );
      }

      const replyText =
        data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return NextResponse.json({ text: replyText });
    }

    // 2. OPENAI / CHATGPT / XAI GROK / CUSTOM OPENAI-COMPATIBLE ROUTE
    if (
      provider === "openai" ||
      provider === "chatgpt" ||
      provider === "grok" ||
      provider === "custom"
    ) {
      let apiKey = clientApiKey || "";
      let endpoint = "https://api.openai.com/v1/chat/completions";
      let defaultModel = "gpt-4o-mini";
      let providerLabel = "OpenAI";

      if (provider === "grok") {
        apiKey = apiKey || process.env.XAI_API_KEY || process.env.GROK_API_KEY || "";
        endpoint = "https://api.x.ai/v1/chat/completions";
        defaultModel = "grok-2";
        providerLabel = "xAI Grok";
      } else if (provider === "custom") {
        let cleanBase = (baseUrl || "").trim();
        while (cleanBase.endsWith("/")) cleanBase = cleanBase.slice(0, -1);
        if (!cleanBase) {
          return NextResponse.json(
            { error: "Custom provider Base URL is missing. Configure it in Settings." },
            { status: 400 }
          );
        }
        endpoint = cleanBase.endsWith("/chat/completions")
          ? cleanBase
          : `${cleanBase}/chat/completions`;
        defaultModel = "deepseek-chat";
        providerLabel = "Custom AI";
        apiKey = apiKey || "local-no-key";
      } else {
        apiKey = apiKey || process.env.OPENAI_API_KEY || "";
      }

      if (!apiKey) {
        return NextResponse.json(
          { error: `${providerLabel} API key is missing. Add it in Settings.` },
          { status: 400 }
        );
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

      let parsedEndpoint: URL;
      try {
        parsedEndpoint = new URL(endpoint);
      } catch {
        return NextResponse.json({ error: "Invalid AI provider endpoint URL." }, { status: 400 });
      }

      const ALLOWED_AI_HOSTS: Record<string, string> = {
        "api.openai.com": "api.openai.com",
        "api.x.ai": "api.x.ai",
        "api.deepseek.com": "api.deepseek.com",
        "api.groq.com": "api.groq.com",
        "api.mistral.ai": "api.mistral.ai",
        "openrouter.ai": "openrouter.ai",
        "api.together.xyz": "api.together.xyz",
        "generativelanguage.googleapis.com": "generativelanguage.googleapis.com",
        "localhost": "localhost",
        "127.0.0.1": "127.0.0.1",
      };

      const safeHost = ALLOWED_AI_HOSTS[parsedEndpoint.hostname.toLowerCase()];
      if (!safeHost) {
        return NextResponse.json(
          { error: "Unsupported AI provider host. Use an approved provider or localhost." },
          { status: 400 }
        );
      }

      const isLoopback = safeHost === "localhost" || safeHost === "127.0.0.1";
      const safeProtocol = isLoopback && parsedEndpoint.protocol === "http:" ? "http:" : "https:";
      if (!isLoopback && parsedEndpoint.protocol !== "https:") {
        return NextResponse.json(
          { error: "Remote AI endpoints must use HTTPS." },
          { status: 400 }
        );
      }

      const safePort =
        isLoopback && /^[0-9]{1,5}$/.test(parsedEndpoint.port) ? `:${parsedEndpoint.port}` : "";
      const safePath = parsedEndpoint.pathname.replace(/[^a-zA-Z0-9/._-]/g, "");
      const safeFetchUrl = `${safeProtocol}//${safeHost}${safePort}${safePath}`;

      const response = await fetch(safeFetchUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(reqBody),
      });

      const data = await safeParseJson(response);
      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || `${providerLabel} API error (${response.status})` },
          { status: response.status }
        );
      }

      const replyText = data.choices?.[0]?.message?.content || "";
      return NextResponse.json({ text: replyText });
    }

    // 3. ANTHROPIC / CLAUDE ROUTE
    if (provider === "anthropic" || provider === "claude") {
      const apiKey = clientApiKey || process.env.ANTHROPIC_API_KEY;

      if (!apiKey) {
        return NextResponse.json(
          { error: "Claude API key is missing. Add it in Settings." },
          { status: 400 }
        );
      }

      const messages: any[] = normalizedHistory.map((m: any) => ({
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

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(payload),
      });

      const data = await safeParseJson(response);
      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || `Anthropic Claude API error (${response.status})` },
          { status: response.status }
        );
      }

      const replyText = data.content?.[0]?.text || "";
      return NextResponse.json({ text: replyText });
    }

    return NextResponse.json(
      { error: `Provider "${provider}" is not yet configured.` },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to process AI request" },
      { status: 500 }
    );
  }
}
