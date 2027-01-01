
"use strict";

// ============================================
// HOOKLENS AI — FRONTEND ENGINE V1
// Thumbnail Preview + Gemini AI Analysis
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
      event.target.closest("#removeImage")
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
      resolve(result.split(",")[1]);
    };

    reader.onerror = () => {
      reject(new Error("Could not read thumbnail."));
    };

    reader.readAsDataURL(file);
  });
}

// ============================================
// DISPLAY RESULTS
// ============================================

function createList(items) {
  if (!Array.isArray(items)) return "<p>Not available</p>";

  return `<ul>${items.map(item =>
    `<li>${escapeHTML(String(item))}</li>`
  ).join("")}</ul>`;
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function displayResults(analysis) {
  const score = Number(analysis.score);

  resultArea.style.display = "block";

  resultMessage.innerHTML = `
    <div class="analysis-results">

      <h2>Your Thumbnail Analysis</h2>

      <div class="score-box">
        <span class="score-number">${score}/100</span>
        <p>Estimated Packaging Score</p>
      </div>

      <h3>${escapeHTML(analysis.verdict || "Analysis complete")}</h3>

      <p>${escapeHTML(analysis.summary || "")}</p>

      <h3>Strengths</h3>
      ${createList(analysis.strengths)}

      <h3>Areas to Improve</h3>
      ${createList(analysis.weaknesses)}

      <h3>Recommended Improvements</h3>
      ${createList(analysis.improvements)}

      <h3>3 Better Video Titles</h3>
      ${createList(analysis.betterTitles)}

      <h3>3 Opening Hooks</h3>
      ${createList(analysis.hooks)}

      <p class="score-note">
        This is an AI editorial estimate, not a measured CTR
        or guarantee of views.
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
  resultMessage.textContent = "AI is analyzing your thumbnail and title...";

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

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        data.error || "Analysis failed. Please try again."
      );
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

if (analyzeButton) {
  analyzeButton.addEventListener("click", analyzeThumbnail);
}
