import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      prompt,
      systemInstruction,
      temperature,
      apiKey: clientApiKey,
      model,
      provider = "gemini",
    } = body;

    const validTemp =
      typeof temperature === "number" && !isNaN(temperature)
        ? Math.max(0, Math.min(1.2, temperature))
        : 0.7;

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

      // Default to stable gemini-1.5-flash
      let activeModel = model || "gemini-1.5-flash";
      if (activeModel.includes("3.6") || activeModel.includes("2.5")) {
        activeModel = "gemini-1.5-flash";
      }

      const contents: any[] = [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ];

      const payload: any = {
        contents,
        generationConfig: {
          temperature: validTemp,
        },
      };

      if (systemInstruction && systemInstruction.trim()) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction.trim() }],
        };
      }

      const sendGeminiRequest = async (targetModel: string) => {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
        return fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      };

      let response = await sendGeminiRequest(activeModel);
      let data = await response.json();

      // If high demand or 503, retry once on gemini-1.5-pro or 1.5-flash
      if (!response.ok && (response.status === 503 || (data?.error?.message && data.error.message.includes("high demand")))) {
        const fallbackModel = activeModel === "gemini-1.5-flash" ? "gemini-1.5-pro" : "gemini-1.5-flash";
        response = await sendGeminiRequest(fallbackModel);
        data = await response.json();
      }

      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || "Google Gemini API error" },
          { status: response.status }
        );
      }

      const replyText =
        data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return NextResponse.json({ text: replyText });
    }

    // 2. OPENAI / CHATGPT ROUTE
    if (provider === "openai" || provider === "chatgpt") {
      const apiKey = clientApiKey || process.env.OPENAI_API_KEY;

      if (!apiKey) {
        return NextResponse.json(
          { error: "OpenAI API key is missing. Add it in Settings." },
          { status: 400 }
        );
      }

      const messages: any[] = [];
      if (systemInstruction && systemInstruction.trim()) {
        messages.push({ role: "system", content: systemInstruction.trim() });
      }
      messages.push({ role: "user", content: prompt });

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model || "gpt-4o-mini",
          temperature: validTemp,
          messages,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || "OpenAI API error" },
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

      const payload: any = {
        model: model || "claude-3-5-haiku-latest",
        max_tokens: 4096,
        temperature: validTemp,
        messages: [{ role: "user", content: prompt }],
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

      const data = await response.json();
      if (!response.ok) {
        return NextResponse.json(
          { error: data?.error?.message || "Anthropic Claude API error" },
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
