import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();
console.log("✅ WORDFREFINE BACKEND VERSION 3 (AUTO-LANG) RUNNING");

const app = express();
app.use(cors());
app.use(express.json());
app.get("/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 5000;

// Sanity check: API key present
if (!process.env.OPENAI_API_KEY) {
  console.error("❌ Missing OPENAI_API_KEY. Add it to your .env file and restart.");
  process.exit(1);
}

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * GET /
 */
app.get("/", (req, res) => {
  res.json({ ok: true, service: "wordrefine-backend", version: "3-auto-lang" });
});

/**
 * POST /rewrite
 * Body: { text: string, mode?: "fluent"|"academic"|"business"|"casual" }
 *
 * Behavior:
 * - Auto-detect language implicitly
 * - Output MUST be SAME language as input (no translation)
 * - Return ONLY rewritten text
 */
app.post("/rewrite", async (req, res) => {
  try {
    const { text, mode = "fluent" } = req.body ?? {};

    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Please send JSON: { text: string }" });
    }

    if (text.length > 4000) {
      return res.status(400).json({ error: "Text too long (max 4000 characters)." });
    }

    const normalizedMode = String(mode).toLowerCase();
    const modeText =
      {
        fluent: "Make it clearer and more fluent.",
        academic: "Use an academic, formal tone.",
        business: "Use a professional business tone.",
        casual: "Use a simple, casual tone.",
      }[normalizedMode] || "Make it clearer and more fluent.";

    // Strong instruction: DO NOT TRANSLATE, keep SAME language as input.
    const system = `
You are a rewriting assistant.
CRITICAL: Keep the output in the SAME language as the input. DO NOT translate.
Preserve the original meaning.
Return ONLY the rewritten text (no quotes, no explanation).
`.trim();

    const user = `
${modeText}

Text:
${text}
`.trim();

    const response = await openai.responses.create({
      model: "gpt-4o-mini",
      input: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    });

    return res.json({
      mode: normalizedMode,
      detectedLanguage: "auto",
      result: response.output_text,
    });
  } catch (error) {
    console.error("Rewrite error:", error?.message || error);
    return res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});