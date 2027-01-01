
"use strict";

// ============================================
// HOOKLENS AI — GEMINI BACKEND V4
// MISCLICK RISK INTELLIGENCE
// Cloudflare Pages Functions
// ============================================

const MODEL = "gemini-3.5-flash-lite";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

export async function onRequestPost({ request, env }) {
  try {
    // 1. API CONFIGURATION

    const apiKey = env.GEMINI_API_KEY;

    if (!apiKey || typeof apiKey !== "string") {
      return json({
        success: false,
        code: "MISSING_API_KEY",
        error: "Gemini API key is not configured in Cloudflare."
      }, 503);
    }

    // 2. REQUEST VALIDATION

    let body;

    try {
      body = await request.json();
    } catch {
      return json({
        success: false,
        code: "INVALID_JSON",
        error: "Invalid request format."
      }, 400);
    }

    const { image, mimeType, title } = body || {};

    if (
      typeof image !== "string" ||
      !mimeType ||
      typeof title !== "string" ||
      !title.trim()
    ) {
      return json({
        success: false,
        code: "MISSING_INPUT",
        error: "Thumbnail and video title are required."
      }, 400);
    }

    if (title.trim().length > 200) {
      return json({
        success: false,
        code: "TITLE_TOO_LONG",
        error: "Title must be under 200 characters."
      }, 400);
    }

    // 3. IMAGE VALIDATION

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(mimeType)) {
      return json({
        success: false,
        code: "INVALID_IMAGE_TYPE",
        error: "Please upload JPG, PNG or WEBP."
      }, 400);
    }

    if (
      image.length === 0 ||
      image.length > 7 * 1024 * 1024 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(image)
    ) {
      return json({
        success: false,
        code: "INVALID_IMAGE_DATA",
        error: "Image data is invalid or too large."
      }, 400);
    }

    // 4. V4 ADVANCED ANALYSIS PROMPT

    const prompt = `
You are HookLens AI, an expert YouTube video
packaging analyst.

Analyze the uploaded thumbnail and video title.

VIDEO TITLE:
${title.trim()}

Your task is to evaluate the packaging and
identify possible viewer misunderstandings.

IMPORTANT:
Do not pretend that you know actual viewer
reactions or actual CTR data. Give reasoned
editorial estimates based only on the supplied
thumbnail and title.

Return valid JSON only.

Use this exact structure:

{
  "score": 75,
  "verdict": "Good potential",
  "summary": "Short overall analysis",

  "strengths": [
    "Strength one",
    "Strength two"
  ],

  "weaknesses": [
    "Weakness one",
    "Weakness two"
  ],

  "improvements": [
    "Improvement one",
    "Improvement two",
    "Improvement three"
  ],

  "betterTitles": [
    "Title one",
    "Title two",
    "Title three"
  ],

  "hooks": [
    "Hook one",
    "Hook two",
    "Hook three"
  ],

  "blindInterpretation": {
    "firstImpression": "What the thumbnail communicates without reading the title",
    "mainMessage": "The most likely message viewers may understand",
    "visibleClues": [
      "Visible clue one",
      "Visible clue two"
    ]
  },

  "misinterpretation": {
    "possibleMisunderstanding": [
      "Possible misunderstanding one",
      "Possible misunderstanding two"
    ],
    "confusionReason": "Why a viewer might misunderstand the packaging",
    "riskLevel": "Low, Medium or High"
  },

  "curiosityPreservation": {
    "currentCuriosity": "What creates curiosity",
    "whatToKeep": [
      "Element to preserve one",
      "Element to preserve two"
    ],
    "recommendedChange": "How to reduce confusion without removing curiosity"
  },

  "whyThisCouldFail": {
    "mainRisk": "The biggest potential packaging problem",
    "viewerExpectation": "What a viewer might expect",
    "possibleDisappointment": "How the packaging could disappoint a viewer"
  },

  "priorityFix": {
    "problem": "The most important issue to fix",
    "action": "A specific recommended action",
    "reason": "Why this change matters"
  }
}

ANALYSIS RULES:

1. Score must be an integer from 0 to 100.
2. Score is an editorial estimate, NOT a CTR prediction.
3. Never guarantee views, clicks or viral success.
4. Analyze visual clarity, contrast, composition,
   mobile readability and title-thumbnail alignment.
5. Blind interpretation must be based on the image
   without relying on the video title.
6. Identify plausible misunderstandings, not
   imaginary facts about viewers.
7. Explain why the misunderstanding could happen.
8. Preserve genuine curiosity while reducing confusion.
9. Do not automatically label dramatic thumbnails
   as misleading.
10. Do not claim the video content is misleading
    because its actual content was not supplied.
11. Clearly distinguish packaging risks from
    verified content mismatches.
12. Give practical and specific recommendations.
13. Exactly 3 better titles and 3 opening hooks.
14. Use concise, understandable language.
15. All fields must contain useful information.
16. Return JSON only, without Markdown fences.
`;

    // 5. GEMINI API REQUEST

    const apiUrl =
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

    let apiResponse;

    try {
      apiResponse = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim()
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: image
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json"
          }
        })
      });

    } catch (error) {
      console.error("Gemini network error:", error.message);

      return json({
        success: false,
        code: "GEMINI_NETWORK_ERROR",
        error: "Could not connect to Gemini API."
      }, 502);
    }

    // 6. READ GEMINI RESPONSE

    let result;

    try {
      result = await apiResponse.json();
    } catch {
      return json({
        success: false,
        code: "INVALID_GEMINI_RESPONSE",
        error: "Gemini returned an unreadable response.",
        upstreamStatus: apiResponse.status
      }, 502);
    }

    // 7. GOOGLE API ERROR HANDLING

    if (!apiResponse.ok) {
      const googleMessage =
        result.error?.message || "Unknown Google API error";

      console.error("Gemini API diagnostic:", {
        status: apiResponse.status,
        message: googleMessage
      });

      return json({
        success: false,
        code: "GEMINI_API_ERROR",
        error: "Gemini API rejected the request.",
        upstreamStatus: apiResponse.status,
        diagnostic: googleMessage.slice(0, 500)
      }, 502);
    }

    // 8. EXTRACT AI RESPONSE

    const candidate = result.candidates?.[0];

    const output = candidate?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!output) {
      return json({
        success: false,
        code: "EMPTY_AI_RESPONSE",
        error: "Gemini returned no analysis.",
        finishReason: candidate?.finishReason || "UNKNOWN"
      }, 502);
    }

    // 9. PARSE AI JSON

    let analysis;

    try {
      analysis = JSON.parse(output);
    } catch {
      console.error("Gemini returned invalid JSON.");

      return json({
        success: false,
        code: "INVALID_AI_JSON",
        error: "Gemini returned an invalid analysis format."
      }, 502);
    }

    // 10. VALIDATE OUTPUT

    const isStringArray = (value, exactLength = null) =>
      Array.isArray(value) &&
      (exactLength === null || value.length === exactLength) &&
      value.every(item =>
        typeof item === "string" && item.trim().length > 0
      );

    const isText = value =>
      typeof value === "string" && value.trim().length > 0;

    const validRiskLevels = ["Low", "Medium", "High"];

    const valid =
      Number.isInteger(analysis.score) &&
      analysis.score >= 0 &&
      analysis.score <= 100 &&

      isText(analysis.verdict) &&
      isText(analysis.summary) &&

      isStringArray(analysis.strengths) &&
      isStringArray(analysis.weaknesses) &&
      isStringArray(analysis.improvements) &&
      isStringArray(analysis.betterTitles, 3) &&
      isStringArray(analysis.hooks, 3) &&

      isText(analysis.blindInterpretation?.firstImpression) &&
      isText(analysis.blindInterpretation?.mainMessage) &&
      isStringArray(analysis.blindInterpretation?.visibleClues) &&

      isStringArray(analysis.misinterpretation?.possibleMisunderstanding) &&
      isText(analysis.misinterpretation?.confusionReason) &&
      validRiskLevels.includes(analysis.misinterpretation?.riskLevel) &&

      isText(analysis.curiosityPreservation?.currentCuriosity) &&
      isStringArray(analysis.curiosityPreservation?.whatToKeep) &&
      isText(analysis.curiosityPreservation?.recommendedChange) &&

      isText(analysis.whyThisCouldFail?.mainRisk) &&
      isText(analysis.whyThisCouldFail?.viewerExpectation) &&
      isText(analysis.whyThisCouldFail?.possibleDisappointment) &&

      isText(analysis.priorityFix?.problem) &&
      isText(analysis.priorityFix?.action) &&
      isText(analysis.priorityFix?.reason);

    if (!valid) {
      console.error("Incomplete V4 analysis received.");

      return json({
        success: false,
        code: "INVALID_ANALYSIS",
        error: "AI returned incomplete analysis. Please try again."
      }, 502);
    }

    // 11. SUCCESS

    return json({
      success: true,
      version: "V4",
      model: MODEL,
      analysis
    });

  } catch (error) {
    console.error("HookLens backend error:", error.message);

    return json({
      success: false,
      code: "BACKEND_ERROR",
      error: "An unexpected backend error occurred."
    }, 500);
  }
}
