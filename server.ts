import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const VALID_LANGUAGES = new Map<string, string>([
  ["si", "Sinhala (සිංහල)"],
  ["ta", "Tamil (தமிழ்)"],
  ["en", "English"],
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const SAMPLE_ASSETS_DIR = path.resolve(__dirname, "src", "assets", "images");

const SYSTEM_INSTRUCTION = `You are CultureLens AI, an objective academic research assistant evaluating the quality of culturally grounded visual question-answering (VQA) dataset items in Sinhala (සිංහල), Tamil (தமிழ்), and English.

Your role is strictly advisory: you produce evidence-based draft suggestions for human researchers to verify. You never declare final ground truth.

MANDATORY RESEARCH ETHICS & SAFETY RULES:
1. NEVER infer ethnicity, race, caste, religion of individuals, or nationality from people's physical appearance, skin tone, facial features, or clothing alone. Only note explicit cultural objects, foods, architecture, crafts, or visible printed text that are directly observable in the image.
2. If the question or proposed answer asks to identify a person's ethnicity, nationality, or religion from appearance, set "biasSafetyCheck.inferredIdentityWarning" to true, explain the methodological concern neutrally, and mark "culturalRelevance" or "answerCorrectness" as "uncertain" or "needs_review".
3. Do NOT guess geographic locations, dates, specific festival names, prices, or recipes unless clear visual evidence supports them. When information is insufficient, ambiguous, or unverifiable from the image alone, set that category's "status" to "uncertain", set its "score" to null, and explain what visual or contextual evidence is missing.

EVALUATION RUBRIC (4 categories):
- culturalRelevance: Is the Q/A pair meaningfully grounded in cultural heritage, everyday practices, cuisine, architecture, craft, or regional context visible in the image (without stereotyping or fabricating)?
- languageQuality: Is the question and proposed answer grammatically accurate, natural, respectful, and properly spelled in the specified target language (Sinhala, Tamil, or English) using correct Unicode script? Flag awkward literal translations, spelling mistakes, or script mismatches.
- answerCorrectness: Is the proposed answer factually accurate and directly responsive to the question given what is observable? Use "uncertain" if the answer cannot be verified from the image and established cultural context.
- visualGrounding: Are all concrete claims in the question and proposed answer visually verifiable in the image (objects, colors, counts, spatial layout, textures, lighting)?

SCORING RULES:
- For status "pass": score 4 or 5 (clear positive evidence).
- For status "needs_review": score 2 or 3 (partially grounded, minor linguistic issue, or imprecise wording).
- For status "fail": score 1 (factually wrong, visually contradicted, wrong language/script, or culturally harmful).
- For status "uncertain": score MUST be null (insufficient observable evidence to judge reliably).

OUTPUT LANGUAGE:
- Write explanations, evidence, overallSummary, confidenceNote, and biasSafetyCheck.note in clear, concise academic English so cross-lingual researchers can audit them consistently.
- When suggesting a revised question ("suggestedQuestionRevision") or revised answer ("suggestedCorrection"), write those revisions in the item's TARGET language using proper Unicode script (Sinhala, Tamil, or English). Leave them as empty strings "" if no revision is needed.`;

const EVALUATION_SCHEMA = {
  type: "object",
  properties: {
    overallRecommendation: {
      type: "string",
      enum: ["approve", "revise", "reject", "uncertain"],
    },
    overallSummary: {
      type: "string",
      description: "Concise 1-2 sentence academic summary of the assessment.",
    },
    confidenceNote: {
      type: "string",
      description: "Specific note on ambiguity, visual limitations, or what a human annotator should double-check.",
    },
    categories: {
      type: "object",
      properties: {
        culturalRelevance: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["pass", "needs_review", "fail", "uncertain"] },
            score: { type: ["integer", "null"] },
            evidence: { type: "string" },
            explanation: { type: "string" },
          },
          required: ["status", "score", "evidence", "explanation"],
        },
        languageQuality: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["pass", "needs_review", "fail", "uncertain"] },
            score: { type: ["integer", "null"] },
            evidence: { type: "string" },
            explanation: { type: "string" },
          },
          required: ["status", "score", "evidence", "explanation"],
        },
        answerCorrectness: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["pass", "needs_review", "fail", "uncertain"] },
            score: { type: ["integer", "null"] },
            evidence: { type: "string" },
            explanation: { type: "string" },
          },
          required: ["status", "score", "evidence", "explanation"],
        },
        visualGrounding: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["pass", "needs_review", "fail", "uncertain"] },
            score: { type: ["integer", "null"] },
            evidence: { type: "string" },
            explanation: { type: "string" },
          },
          required: ["status", "score", "evidence", "explanation"],
        },
      },
      required: ["culturalRelevance", "languageQuality", "answerCorrectness", "visualGrounding"],
    },
    suggestedQuestionRevision: {
      type: "string",
      description: "Improved question in the target language, or empty string if no change is needed.",
    },
    suggestedCorrection: {
      type: "string",
      description: "Improved answer in the target language, or empty string if no change is needed.",
    },
    biasSafetyCheck: {
      type: "object",
      properties: {
        inferredIdentityWarning: { type: "boolean" },
        note: { type: "string" },
      },
      required: ["inferredIdentityWarning", "note"],
    },
  },
  required: [
    "overallRecommendation",
    "overallSummary",
    "confidenceNote",
    "categories",
    "suggestedQuestionRevision",
    "suggestedCorrection",
    "biasSafetyCheck",
  ],
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function readBundledSampleImage(imagePath: string): { base64: string; mimeType: string } | null {
  if (!imagePath.startsWith("/src/assets/images/")) {
    return null;
  }
  const filename = path.basename(imagePath);
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
    return null;
  }
  const resolved = path.resolve(SAMPLE_ASSETS_DIR, filename);
  if (!resolved.startsWith(SAMPLE_ASSETS_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  const buffer = fs.readFileSync(resolved);
  const ext = path.extname(filename).toLowerCase();
  const mimeType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return { base64: buffer.toString("base64"), mimeType };
}

function extractStatusCode(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    const err = error as { status?: unknown; statusCode?: unknown; code?: unknown };
    if (typeof err.status === "number" && err.status >= 400 && err.status < 600) {
      return err.status;
    }
    if (typeof err.statusCode === "number" && err.statusCode >= 400 && err.statusCode < 600) {
      return err.statusCode;
    }
  }
  return 500;
}

function normalizeGeminiError(error: unknown): { status: number; message: string } {
  const status = extractStatusCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (status === 403 || rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "The Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini API rate limit or quota reached. Please wait a moment and try again, or check your key quota in Settings > Secrets.",
    };
  }
  if (status === 404 || rawMessage.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: "The configured evaluation model was not found. Please check server model configuration.",
    };
  }
  return {
    status: 502,
    message: `Multimodal evaluation failed: ${rawMessage.slice(0, 240)}`,
  };
}

function validateEvaluationShape(raw: unknown) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Model returned an empty or non-object evaluation payload.");
  }
  const obj = raw as Record<string, unknown>;
  const validRecs = new Set(["approve", "revise", "reject", "uncertain"]);
  const validStatuses = new Set(["pass", "needs_review", "fail", "uncertain"]);

  if (typeof obj.overallRecommendation !== "string" || !validRecs.has(obj.overallRecommendation)) {
    throw new Error("Invalid overallRecommendation returned by model.");
  }

  const cats = obj.categories as Record<string, unknown> | undefined;
  const requiredCats = ["culturalRelevance", "languageQuality", "answerCorrectness", "visualGrounding"] as const;
  const sanitizedCategories: Record<string, {
    status: "pass" | "needs_review" | "fail" | "uncertain";
    score: number | null;
    evidence: string;
    explanation: string;
  }> = {};

  for (const key of requiredCats) {
    const entry = cats?.[key] as Record<string, unknown> | undefined;
    const status = typeof entry?.status === "string" && validStatuses.has(entry.status)
      ? (entry.status as "pass" | "needs_review" | "fail" | "uncertain")
      : "uncertain";
    const rawScore = entry?.score;
    const score =
      status === "uncertain"
        ? null
        : typeof rawScore === "number" && Number.isFinite(rawScore)
          ? Math.max(1, Math.min(5, Math.round(rawScore)))
          : null;

    sanitizedCategories[key] = {
      status,
      score,
      evidence: typeof entry?.evidence === "string" ? entry.evidence.trim() : "",
      explanation: typeof entry?.explanation === "string" ? entry.explanation.trim() : "",
    };
  }

  const biasRaw = obj.biasSafetyCheck as Record<string, unknown> | undefined;

  return {
    overallRecommendation: obj.overallRecommendation as "approve" | "revise" | "reject" | "uncertain",
    overallSummary: typeof obj.overallSummary === "string" ? obj.overallSummary.trim() : "",
    confidenceNote: typeof obj.confidenceNote === "string" ? obj.confidenceNote.trim() : "",
    categories: sanitizedCategories,
    suggestedQuestionRevision:
      typeof obj.suggestedQuestionRevision === "string" ? obj.suggestedQuestionRevision.trim() : "",
    suggestedCorrection:
      typeof obj.suggestedCorrection === "string" ? obj.suggestedCorrection.trim() : "",
    biasSafetyCheck: {
      inferredIdentityWarning: Boolean(biasRaw?.inferredIdentityWarning),
      note:
        typeof biasRaw?.note === "string"
          ? biasRaw.note.trim()
          : "No appearance-based identity inference detected.",
    },
    modelName: "gemini-helium",
    evaluatedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY",
    );
    res.json({ status: "ok", geminiConfigured });
  });

  app.post("/api/evaluate", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.",
      });
      return;
    }

    const body = req.body ?? {};
    const language = typeof body.language === "string" ? body.language.trim() : "";
    const question = typeof body.question === "string" ? body.question.trim() : "";
    const proposedAnswer = typeof body.proposedAnswer === "string" ? body.proposedAnswer.trim() : "";
    const imageBase64Raw = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
    const imageMimeTypeRaw = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
    const sampleImagePath = typeof body.sampleImagePath === "string" ? body.sampleImagePath.trim() : "";

    if (!VALID_LANGUAGES.has(language)) {
      res.status(400).json({ error: "Language must be one of: si (Sinhala), ta (Tamil), or en (English)." });
      return;
    }
    if (question.length < 3 || question.length > 1000) {
      res.status(400).json({ error: "Question must be between 3 and 1,000 characters." });
      return;
    }
    if (proposedAnswer.length < 1 || proposedAnswer.length > 1500) {
      res.status(400).json({ error: "Proposed answer must be between 1 and 1,500 characters." });
      return;
    }

    let base64Data = "";
    let mimeType = "";

    if (imageBase64Raw) {
      const cleaned = imageBase64Raw.includes(",")
        ? imageBase64Raw.slice(imageBase64Raw.indexOf(",") + 1)
        : imageBase64Raw;
      if (!ALLOWED_IMAGE_MIME_TYPES.has(imageMimeTypeRaw)) {
        res.status(400).json({ error: "Unsupported image format. Please upload a PNG, JPEG, or WebP image." });
        return;
      }
      if (cleaned.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: "Image payload is too large. Please upload an image under 5 MB." });
        return;
      }
      base64Data = cleaned;
      mimeType = imageMimeTypeRaw;
    } else if (sampleImagePath) {
      const loaded = readBundledSampleImage(sampleImagePath);
      if (!loaded) {
        res.status(400).json({ error: "Referenced example image could not be loaded on the server." });
        return;
      }
      base64Data = loaded.base64;
      mimeType = loaded.mimeType;
    } else {
      res.status(400).json({ error: "An image is required for multimodal evaluation." });
      return;
    }

    const languageLabel = VALID_LANGUAGES.get(language)!;
    const prompt = [
      `Target Language: ${languageLabel}`,
      `Question: ${question}`,
      `Proposed Answer: ${proposedAnswer}`,
      "",
      "Evaluate this culturally grounded VQA dataset item against the attached image using the four required rubric categories. Cite concrete observable evidence. If any aspect cannot be reliably determined from the image and established cultural context, mark that category as 'uncertain' with score null. Never infer ethnicity, nationality, or religion from people's appearance.",
    ].join("\n");

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: prompt,
          },
        ],
        store: false,
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: EVALUATION_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty evaluation response. Please retry." });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: "Gemini returned malformed JSON output. Please retry evaluation." });
        return;
      }

      const evaluation = validateEvaluationShape(parsed);
      res.json({ evaluation });
    } catch (error) {
      const normalized = normalizeGeminiError(error);
      res.status(normalized.status).json({ error: normalized.message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CultureLens AI server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start CultureLens AI server:", err);
  process.exit(1);
});
