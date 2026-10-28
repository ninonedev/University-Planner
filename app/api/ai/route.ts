import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { prompt, systemInstruction, temperature, apiKey: clientApiKey, model } = body;
    const apiKey = clientApiKey || process.env.AI_API_KEY || process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ error: "API key not configured" }, { status: 400 });
    }

    const messages = [];
    if (systemInstruction && typeof systemInstruction === "string" && systemInstruction.trim()) {
      messages.push({ role: "system", content: systemInstruction.trim() });
    }
    messages.push({ role: "user", content: prompt });

    const validTemp = typeof temperature === "number" && !isNaN(temperature)
      ? Math.max(0, Math.min(1.2, temperature))
      : 0.7;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey,
      },
      body: JSON.stringify({
        model: model || "gpt-4o-mini",
        temperature: validTemp,
        messages,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json({ error: data?.error?.message || "OpenAI API error" }, { status: response.status });
    }

    const replyText = data.choices?.[0]?.message?.content || "";
    return NextResponse.json({ text: replyText });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to process request" }, { status: 500 });
  }
}
