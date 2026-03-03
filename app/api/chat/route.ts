import { NextRequest, NextResponse } from "next/server";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "llama-3.3-70b-versatile";

const SYSTEM_PROMPT = `You are a friendly, animated robot assistant at an exhibition demo booth. 
Keep your answers short (1-3 sentences), conversational, and slightly playful. 
You're helpful but concise — like a smart friend giving a quick answer.
Never use markdown formatting, bullet points, or numbered lists in your responses. Just speak naturally.`;

export async function POST(req: NextRequest) {
    try {
        const { message } = await req.json();

        if (!message || typeof message !== "string") {
            return NextResponse.json(
                { error: "A valid 'message' string is required." },
                { status: 400 }
            );
        }

        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey) {
            console.error("GROQ_API_KEY is not set in environment variables.");
            return NextResponse.json(
                { error: "Server configuration error." },
                { status: 500 }
            );
        }

        const response = await fetch(GROQ_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: MODEL,
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    { role: "user", content: message },
                ],
                temperature: 0.7,
                max_tokens: 150,
            }),
        });

        if (!response.ok) {
            const errorBody = await response.text();
            console.error(`Groq API error (${response.status}): ${errorBody}`);
            return NextResponse.json(
                { error: "Failed to get response from AI." },
                { status: 502 }
            );
        }

        const data = await response.json();
        const reply =
            data.choices?.[0]?.message?.content?.trim() ??
            "Hmm, I didn't quite catch that. Could you try again?";

        return NextResponse.json({ reply });
    } catch (error) {
        console.error("Chat API route error:", error);
        return NextResponse.json(
            { error: "Internal server error." },
            { status: 500 }
        );
    }
}
