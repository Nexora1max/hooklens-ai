
"use strict";

// ============================================
// HOOKLENS AI — FRONTEND ENGINE V4
// MISCLICK RISK INTELLIGENCE
// ============================================

const uploadArea = document.getElementById("uploadArea");
const thumbnailInput = document.getElementById("thumbnailInput");
const uploadPlaceholder = document.getElementById("uploadPlaceholder");
const previewImage = document.getElementById("previewImage");
const removeImage = document.getElementById("removeImage");

const videoTitle = document.getElementById("videoTitle");
const analyzeButton = document.getElementById("analyzeButton");
const resultArea = document.getElementById("resultArea");
const resultMessage = document.getElementById("resultMessage");

let selectedFile = null;

// ============================================
// IMAGE UPLOAD
// ============================================

function showPreview(file) {
  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    alert("Please upload JPG, PNG or WEBP image.");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Image must be smaller than 5 MB.");
    return;
  }

  selectedFile = file;

  const reader = new FileReader();

  reader.onload = function (event) {
    previewImage.src = event.target.result;
    previewImage.style.display = "block";

    if (uploadPlaceholder) {
      uploadPlaceholder.style.display = "none";
    }

    if (removeImage) {
      removeImage.style.display = "inline-block";
    }
  };

  reader.onerror = function () {
    selectedFile = null;
    alert("Could not preview this image. Try another image.");
  };

  reader.readAsDataURL(file);
}

if (thumbnailInput) {
  thumbnailInput.addEventListener("change", function () {
    showPreview(this.files[0]);
  });
}

if (uploadArea && thumbnailInput) {
  uploadArea.addEventListener("click", function (event) {
    if (
      event.target === removeImage ||
      (event.target.closest &&
       event.target.closest("#removeImage"))
    ) return;

    thumbnailInput.click();
  });

  uploadArea.addEventListener("dragover", function (event) {
    event.preventDefault();
    uploadArea.classList.add("drag-over");
  });

  uploadArea.addEventListener("dragleave", function () {
    uploadArea.classList.remove("drag-over");
  });

  uploadArea.addEventListener("drop", function (event) {
    event.preventDefault();
    uploadArea.classList.remove("drag-over");

    const file = event.dataTransfer.files[0];
    showPreview(file);
  });
}

// ============================================
// REMOVE IMAGE
// ============================================

if (removeImage) {
  removeImage.addEventListener("click", function (event) {
    event.stopPropagation();

    selectedFile = null;
    thumbnailInput.value = "";
    previewImage.src = "";
    previewImage.style.display = "none";

    if (uploadPlaceholder) {
      uploadPlaceholder.style.display = "block";
    }

    removeImage.style.display = "none";
  });
}

// ============================================
// IMAGE TO BASE64
// ============================================

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = reader.result;

      if (typeof result !== "string" || !result.includes(",")) {
        reject(new Error("Invalid image data."));
        return;
      }

      resolve(result.split(",")[1]);
    };

    reader.onerror = () => {
      reject(new Error("Could not read thumbnail."));
    };

    reader.readAsDataURL(file);
  });
}

// ============================================
// HTML SECURITY
// ============================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function safeText(value, fallback = "Not available") {
  return typeof value === "string" && value.trim()
    ? escapeHTML(value.trim())
    : fallback;
}

function createList(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return "<p>Not available</p>";
  }

  return `<ul>${items.map(item =>
    `<li>${safeText(item)}</li>`
  ).join("")}</ul>`;
}

function createSection(title, content) {
  return `
    <section class="intelligence-section">
      <h3>${escapeHTML(title)}</h3>
      ${content}
    </section>
  `;
}

function createInfo(label, value) {
  return `
    <div class="intelligence-info">
      <strong>${escapeHTML(label)}</strong>
      <p>${safeText(value)}</p>
    </div>
  `;
}

// ============================================
// ADVANCED INTELLIGENCE SECTIONS
// ============================================

function renderBlindInterpretation(data) {
  if (!data) return "";

  return createSection(
    "01. Blind Interpretation",
    `
      ${createInfo("First Impression", data.firstImpression)}
      ${createInfo("Main Message", data.mainMessage)}
      <h4>Visible Clues</h4>
      ${createList(data.visibleClues)}
    `
  );
}

function renderMisinterpretation(data) {
  if (!data) return "";

  const risk = ["Low", "Medium", "High"].includes(data.riskLevel)
    ? data.riskLevel
    : "Not available";

  return createSection(
    "02. Misinterpretation Risk",
    `
      <div class="risk-level">
        <span>Estimated Risk Level</span>
        <strong>${escapeHTML(risk)}</strong>
      </div>
      <h4>Possible Misunderstandings</h4>
      ${createList(data.possibleMisunderstanding)}
      ${createInfo("Why Confusion Could Happen", data.confusionReason)}
    `
  );
}

function renderCuriosity(data) {
  if (!data) return "";

  return createSection(
    "03. Curiosity Preservation",
    `
      ${createInfo("Current Curiosity", data.currentCuriosity)}
      <h4>What to Keep</h4>
      ${createList(data.whatToKeep)}
      ${createInfo("Recommended Change", data.recommendedChange)}
    `
  );
}

function renderFailure(data) {
  if (!data) return "";

  return createSection(
    "04. Why This Could Fail",
    `
      ${createInfo("Main Risk", data.mainRisk)}
      ${createInfo("Possible Viewer Expectation", data.viewerExpectation)}
      ${createInfo("Possible Disappointment", data.possibleDisappointment)}
    `
  );
}

function renderPriorityFix(data) {
  if (!data) return "";

  return createSection(
    "05. Your Priority Fix",
    `
      ${createInfo("Main Problem", data.problem)}
      ${createInfo("Recommended Action", data.action)}
      ${createInfo("Why It Matters", data.reason)}
    `
  );
}

// ============================================
// DISPLAY RESULTS
// ============================================

function displayResults(analysis) {
  if (!analysis || typeof analysis !== "object") {
    throw new Error("AI returned invalid analysis data.");
  }

  const score = Number(analysis.score);

  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new Error("AI returned an invalid score.");
  }

  const advancedResults = [
    renderBlindInterpretation(analysis.blindInterpretation),
    renderMisinterpretation(analysis.misinterpretation),
    renderCuriosity(analysis.curiosityPreservation),
    renderFailure(analysis.whyThisCouldFail),
    renderPriorityFix(analysis.priorityFix)
  ].join("");

  resultArea.style.display = "block";

  resultMessage.innerHTML = `
    <div class="analysis-results">

      <h2>Your Thumbnail Analysis</h2>

      <div class="score-box">
        <span class="score-number">${score}/100</span>
        <p>Estimated Packaging Score</p>
      </div>

      <h3>${safeText(analysis.verdict, "Analysis complete")}</h3>

      <p>${safeText(analysis.summary)}</p>

      ${createSection(
        "Strengths",
        createList(analysis.strengths)
      )}

      ${createSection(
        "Areas to Improve",
        createList(analysis.weaknesses)
      )}

      ${createSection(
        "Recommended Improvements",
        createList(analysis.improvements)
      )}

      ${createSection(
        "3 Better Video Titles",
        createList(analysis.betterTitles)
      )}

      ${createSection(
        "3 Opening Hooks",
        createList(analysis.hooks)
      )}

      <div class="advanced-intelligence">
        <h2>HookLens Intelligence</h2>
        <p>Understand how your video packaging could be interpreted.</p>

        ${advancedResults || "<p>Advanced analysis is unavailable.</p>"}
      </div>

      <p class="score-note">
        This is an AI editorial estimate, not measured CTR,
        verified viewer behavior or a guarantee of views.
      </p>

    </div>
  `;

  resultArea.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// ============================================
// ANALYZE THUMBNAIL
// ============================================

async function analyzeThumbnail() {
  const title = videoTitle?.value.trim();

  if (!selectedFile) {
    alert("Please upload a thumbnail first.");
    return;
  }

  if (!title) {
    alert("Please enter your video title.");
    return;
  }

  if (title.length > 200) {
    alert("Video title must be under 200 characters.");
    return;
  }

  analyzeButton.disabled = true;
  analyzeButton.textContent = "Analyzing...";

  resultArea.style.display = "block";
  resultMessage.textContent =
    "HookLens AI is checking your thumbnail, viewer interpretation and misclick risks...";

  try {
    const image = await fileToBase64(selectedFile);

    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        image,
        mimeType: selectedFile.type,
        title
      })
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error(
        `Server returned an invalid response. HTTP ${response.status}`
      );
    }

    if (!response.ok || !data.success) {
      const details = [
        data.error || "Analysis failed.",
        data.code ? `Error code: ${data.code}` : "",
        data.upstreamStatus
          ? `Google status: ${data.upstreamStatus}`
          : "",
        data.diagnostic || ""
      ].filter(Boolean).join("\n");

      throw new Error(details);
    }

    displayResults(data.analysis);

  } catch (error) {
    resultMessage.textContent =
      error.message || "Something went wrong. Please try again.";

  } finally {
    analyzeButton.disabled = false;
    analyzeButton.textContent = "Analyze Thumbnail";
  }
}

// ============================================
// BUTTON EVENT
// ============================================

if (analyzeButton) {
  analyzeButton.addEventListener("click", analyzeThumbnail);
}
