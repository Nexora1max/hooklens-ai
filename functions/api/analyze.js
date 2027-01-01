
"use strict";

// ============================================
// HOOKLENS AI — SECURE GEMINI BACKEND V1
// Cloudflare Pages Functions
// ============================================

const MODEL = "gemini-2.5-flash";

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
    if (!env.GEMINI_API_KEY) {
      return json({
        success: false,
        error: "AI service is not configured."
      }, 503);
    }

    const body = await request.json();

    const { image, mimeType, title } = body || {};

    if (!image || !mimeType || !title) {
      return json({
        success: false,
        error: "Thumbnail and video title are required."
      }, 400);
    }

    if (typeof title !== "string" || title.length > 200) {
      return json({
        success: false,
        error: "Title must be under 200 characters."
      }, 400);
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(mimeType)) {
      return json({
        success: false,
        error: "Unsupported image format."
      }, 400);
    }

    if (
      typeof image !== "string" ||
      image.length > 7 * 1024 * 1024 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(image)
    ) {
      return json({
        success: false,
        error: "Invalid or oversized image."
      }, 400);
    }

    const prompt = `
You are HookLens AI, a professional video packaging analyst.

Analyze the uploaded thumbnail and video title.

VIDEO TITLE:
${title}

Return valid JSON only with this exact structure:

{
  "score": 75,
  "verdict": "Good potential",
  "summary": "Short analysis",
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
    "Opening hook one",
    "Opening hook two",
    "Opening hook three"
  ]
}

Rules:
- Score must be an integer from 0 to 100.
- Score is an editorial estimate, NOT a measured CTR prediction.
- Never guarantee views, clicks or viral success.
- Analyze mobile readability, contrast, composition,
  clarity, visual hierarchy and title-thumbnail alignment.
- Be specific and constructive.
- Provide exactly 3 better titles and 3 hooks.
- Do not invent details that are not visible.
`;

    const apiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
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
      }
    );

    const result = await apiResponse.json();

    if (!apiResponse.ok) {
      console.error("Gemini API error:", result.error?.status);

      return json({
        success: false,
        error: "AI analysis failed. Please try again."
      }, 502);
    }

    const output =
      result.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!output) {
      return json({
        success: false,
        error: "AI returned an empty response."
      }, 502);
    }

    let analysis;

    try {
      analysis = JSON.parse(output);
    } catch {
      return json({
        success: false,
        error: "Could not read AI analysis. Please retry."
      }, 502);
    }

    if (
      !Number.isInteger(analysis.score) ||
      analysis.score < 0 ||
      analysis.score > 100 ||
      !Array.isArray(analysis.betterTitles) ||
      analysis.betterTitles.length !== 3 ||
      !Array.isArray(analysis.hooks) ||
      analysis.hooks.length !== 3
    ) {
      return json({
        success: false,
        error: "AI returned an invalid analysis."
      }, 502);
    }

    return json({
      success: true,
      analysis
    });

  } catch (error) {
    console.error("HookLens backend error:", error.message);

    return json({
      success: false,
      error: "Something went wrong. Please try again."
    }, 500);
  }
}
