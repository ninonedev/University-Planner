import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { prompt, systemInstruction, history, provider, apiKey, model, baseUrl, jsonMode } = await req.json();

    const effectiveKey = apiKey || process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
    const effectiveProvider = provider || "gemini";

    if (effectiveProvider === "gemini") {
      if (!effectiveKey) {
        return NextResponse.json({ error: "Missing Gemini API key." }, { status: 400 });
      }

      const targetModel = (model || "gemini-3.8-flash").replace(/^models\//, "");
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${effectiveKey}`;

      const contents: any[] = [];
      if (Array.isArray(history)) {
        history.forEach((h: any) => {
          contents.push({
            role: h.role === "assistant" || h.role === "model" ? "model" : "user",
            parts: [{ text: h.content || h.parts || "" }]
          });
        });
      }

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

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const errMsg = errJson?.error?.message || `Google API responded with ${res.status} ${res.statusText}`;
        return NextResponse.json({ error: errMsg }, { status: res.status });
      }

      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return NextResponse.json({ text: reply });
    }

    return NextResponse.json({ error: `Provider ${effectiveProvider} not configured.` }, { status: 400 });
  } catch (error: any) {
    console.error("AI route error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}
