
"use strict";

// ============================================
// HOOKLENS AI — GEMINI BACKEND V3
// Cloudflare Pages Functions
// Updated Model + Secure API Handling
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
    // 1. Check API configuration
    const apiKey = env.GEMINI_API_KEY;

    if (!apiKey || typeof apiKey !== "string") {
      return json({
        success: false,
        code: "MISSING_API_KEY",
        error: "Gemini API key is not configured in Cloudflare."
      }, 503);
    }

    // 2. Read request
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

    if (title.length > 200) {
      return json({
        success: false,
        code: "TITLE_TOO_LONG",
        error: "Title must be under 200 characters."
      }, 400);
    }

    // 3. Validate image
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
      image.length > 7 * 1024 * 1024 ||
      image.length === 0 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(image)
    ) {
      return json({
        success: false,
        code: "INVALID_IMAGE_DATA",
        error: "Image data is invalid or too large."
      }, 400);
    }

    // 4. Prepare analysis prompt
    const prompt = `
You are HookLens AI, a professional video packaging analyst.

Analyze the uploaded thumbnail and video title.

VIDEO TITLE:
${title.trim()}

Return valid JSON only using this structure:

{
  "score": 75,
  "verdict": "Good potential",
  "summary": "Short analysis",
  "strengths": ["Strength one", "Strength two"],
  "weaknesses": ["Weakness one", "Weakness two"],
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
  ]
}

Rules:
- Score must be an integer from 0 to 100.
- This is an editorial estimate, not a CTR prediction.
- Never guarantee views or viral success.
- Analyze clarity, contrast, composition,
  mobile readability and title-thumbnail alignment.
- Be specific and constructive.
- Exactly 3 better titles and 3 hooks.
- Never invent details that are not visible.
`;

    // 5. Call Gemini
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

    // 6. Read Gemini response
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

    // 7. Diagnose Google API errors
    if (!apiResponse.ok) {
      const googleMessage =
        result.error?.message || "Unknown Google API error";

      console.error("Gemini API diagnostic:", {
        status: apiResponse.status,
        statusText: apiResponse.statusText,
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

    // 8. Extract AI response
    const candidate = result.candidates?.[0];

    const output = candidate?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!output) {
      console.error("Gemini empty response:", {
        finishReason: candidate?.finishReason || "UNKNOWN"
      });

      return json({
        success: false,
        code: "EMPTY_AI_RESPONSE",
        error: "Gemini returned no analysis.",
        finishReason: candidate?.finishReason || "UNKNOWN"
      }, 502);
    }

    // 9. Parse JSON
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

    // 10. Validate AI output
    if (
      !Number.isInteger(analysis.score) ||
      analysis.score < 0 ||
      analysis.score > 100 ||
      typeof analysis.verdict !== "string" ||
      typeof analysis.summary !== "string" ||
      !Array.isArray(analysis.strengths) ||
      !Array.isArray(analysis.weaknesses) ||
      !Array.isArray(analysis.improvements) ||
      !Array.isArray(analysis.betterTitles) ||
      analysis.betterTitles.length !== 3 ||
      !Array.isArray(analysis.hooks) ||
      analysis.hooks.length !== 3
    ) {
      return json({
        success: false,
        code: "INVALID_ANALYSIS",
        error: "AI returned incomplete analysis."
      }, 502);
    }

    // 11. Success
    return json({
      success: true,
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
