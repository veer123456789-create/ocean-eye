import {
  LITTER_LABELS,
  SHORELINE_CUTOFF,
  loadScanner,
  scan,
} from "./scanner.js";
import { openFeedback } from "./feedback.js";
import { initReports } from "./reports.js";

const get = (id) => document.getElementById(id);
const samples = {
  alibag: "Sunset at Alibag Beach, Maharashtra",
  scattered: "Plastic scattered along a shoreline",
  fort: "Bottle close-up at Fort De Russey Beach",
};
const reports = initReports();
const percent = (value) => (100 * value).toFixed(1) + "%";
let models, feedback, current, sourceName, stream, cameraTimer;
let generation = 0,
  cameraPending = false,
  training = false,
  uploadedURL;
let lastSpoken = "";
let stillScans = 0;
let litterSuggestions = 0;

function controls() {
  const canReview =
    !training && !stream && !cameraPending && current?.state === "await-review";
  get("sources").disabled = training || !models;
  get("label").disabled = !canReview;
  get("apply").disabled = !canReview || get("label").value === "";
  get("reset").disabled = training || !!stream || !feedback?.count;
  get("revision").textContent = feedback?.count
    ? "Local revision " +
      feedback.revision +
      " · " +
      feedback.count +
      " reviewed"
    : "Original model";
}

function clearResult() {
  current = null;
  get("scanner").classList.add("scanning");
  get("scores").hidden = true;
  get("shorelineScore").hidden = true;
  get("scene").textContent = "Checking shoreline…";
  get("sceneNote").textContent = "";
  get("litter").textContent = "Waiting for shoreline";
  get("litterNote").textContent = "";
  get("notice").textContent = "";
  get("label").value = "";
  get("feedback").textContent =
    "Review opens after a still photo passes the shoreline check.";
  reports.clear();
  controls();
}

function speak(message) {
  if (
    get("voice").checked &&
    window.speechSynthesis &&
    message !== lastSpoken
  ) {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(message));
    lastSpoken = message;
  }
}

function render(result, live = false, humanLabel) {
  get("scanner").classList.remove("scanning");
  current = result;
  get("sceneBar").value = result.score;
  get("shorelineScore").hidden = false;
  get("sceneNote").textContent =
    "Shoreline score " +
    percent(result.score) +
    " · required " +
    percent(SHORELINE_CUTOFF);
  const passed = result.state === "await-review";
  get("scene").textContent = passed
    ? "Shoreline recognized"
    : "Shoreline unconfirmed";
  get("scores").hidden = !passed;
  if (!passed) {
    get("litter").textContent = "Check skipped";
    get("litterNote").textContent =
      "Try a wider photo showing the beach or water’s edge.";
    get("notice").textContent =
      "Litter scanning and training are paused for this image.";
    speak("Please provide a wider shoreline view.");
  } else {
    const [clean, dirty] = result.scores;
    get("cleanPct").textContent = percent(clean);
    get("dirtyPct").textContent = percent(dirty);
    get("cleanBar").value = clean;
    get("dirtyBar").value = dirty;
    get("litter").textContent =
      dirty > clean ? "Possible visible litter" : "No obvious litter suggested";
    get("litterNote").textContent =
      "Model scores describe what is visible in this crop.";
    get("notice").textContent = live
      ? "Capture a still frame to review it."
      : "A volunteer can confirm or correct this result below.";
    if (!live)
      get("feedback").textContent =
        "Choose the observation that best matches the photo.";
    if (!live) reports.show(sourceName, result, humanLabel);
    speak(get("litter").textContent);
  }
  controls();
}

function showError(message) {
  clearResult();
  get("scanner").classList.remove("scanning");
  get("scene").textContent = "Scan unavailable";
  get("litter").textContent = "Check skipped";
  get("notice").textContent = message;
}

function stopCamera() {
  cameraPending = false;
  clearTimeout(cameraTimer);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  get("video").srcObject = null;
  get("video").hidden = true;
  get("photo").hidden = false;
  get("freeze").hidden = true;
  get("camera").textContent = "Start camera";
}

async function selectPhoto(url, name, sample = "", type = "Photo") {
  const request = ++generation;
  stopCamera();
  if (uploadedURL && uploadedURL !== url) URL.revokeObjectURL(uploadedURL);
  uploadedURL = url.startsWith("blob:") ? url : null;
  clearResult();
  sourceName = name;
  get("sourceType").textContent = type;
  get("caption").textContent = name;
  const photo = get("photo");
  photo.alt = name;
  photo.src = url;
  for (const button of document.querySelectorAll("[data-sample]")) {
    button.setAttribute("aria-pressed", button.dataset.sample === sample);
  }
  try {
    await photo.decode();
    if (request !== generation) return;
    const result = await scan(models, photo);
    if (request !== generation) return;
    stillScans++;
    if (result.state === "await-review" && result.scores[1] > result.scores[0])
      litterSuggestions++;
    get("scanCount").textContent = stillScans;
    get("flagCount").textContent = litterSuggestions;
    render(result);
  } catch {
    if (request === generation)
      showError("Could not read this image. Try a JPG, PNG or WebP photo.");
  }
}

async function liveFrame(request) {
  if (request !== generation || !stream) return;
  try {
    const result = await scan(models, get("video"));
    if (request !== generation) return;
    render(result, true);
    cameraTimer = setTimeout(() => liveFrame(request), 700);
  } catch {
    if (request === generation) {
      stopCamera();
      showError("Camera frames could not be read. Try a photo upload.");
    }
  }
}

async function toggleCamera() {
  const request = ++generation;
  if (stream || cameraPending) {
    stopCamera();
    clearResult();
    get("scene").textContent = "Camera stopped";
    get("notice").textContent =
      "Choose a sample or upload a photo to continue.";
    return;
  }
  clearResult();
  cameraPending = true;
  get("camera").textContent = "Stop camera";
  get("notice").textContent = "Waiting for camera access…";
  try {
    const next = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    if (request !== generation) {
      next.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = next;
    const video = get("video");
    video.srcObject = stream;
    await video.play();
    if (request !== generation) return;
    cameraPending = false;
    get("photo").hidden = true;
    video.hidden = false;
    get("caption").textContent = "Live camera";
    get("sourceType").textContent = "Camera";
    get("freeze").hidden = false;
    document
      .querySelectorAll("[data-sample]")
      .forEach((button) => button.setAttribute("aria-pressed", "false"));
    await liveFrame(request);
  } catch {
    if (request !== generation) return;
    stopCamera();
    showError("Camera unavailable. Allow access, or choose a photo to upload.");
  }
}

get("freeze").addEventListener("click", () => {
  const video = get("video");
  if (!stream || !video.videoWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d").drawImage(video, 0, 0);
  selectPhoto(
    canvas.toDataURL("image/png"),
    "Captured shoreline frame",
    "",
    "Camera still",
  );
});

get("upload").addEventListener("click", () => get("file").click());
get("file").addEventListener("change", (event) => {
  const file = event.target.files[0];
  if (file) selectPhoto(URL.createObjectURL(file), file.name, "", "Upload");
  event.target.value = "";
});
get("camera").addEventListener("click", toggleCamera);
document.querySelectorAll("[data-sample]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.sample;
    selectPhoto("./assets/photos/" + key + ".jpg", samples[key], key, "Sample");
  });
});
get("label").addEventListener("change", controls);

async function applyReview(reset = false) {
  if (training || stream || cameraPending) return;
  const value = get("label").value;
  if (!reset && (current?.state !== "await-review" || value === "")) return;
  if (!reset && value === "skip") {
    reports.withdraw();
    get("feedback").textContent =
      "Marked as uncertain. The report controls are closed and the model revision is unchanged.";
    return;
  }
  training = true;
  reports.setUpdating(true);
  controls();
  const label = Number(value);
  try {
    if (reset) {
      await feedback.reset();
      if (current?.state === "await-review")
        render(await scan(models, current.view));
      get("feedback").textContent =
        "Local reviews cleared. The published litter weights are active.";
    } else {
      const before = current.scores[label];
      if (!feedback) {
        reports.show(sourceName, current, label);
        get("feedback").textContent =
          "Review applied to this report. Browser storage is unavailable for training.";
        return;
      }
      get("feedback").textContent = "Training the local litter classifier…";
      const changed = await feedback.review(current, label);
      const revised = await scan(models, current.view);
      render(revised, false, label);
      get("feedback").textContent = changed
        ? "Saved and reloaded revision " +
          feedback.revision +
          ". " +
          LITTER_LABELS[label] +
          " on this photo: " +
          percent(before) +
          " → " +
          percent(revised.scores[label]) +
          "."
        : "This label was already saved for this photo.";
    }
  } catch (error) {
    get("feedback").textContent =
      "Could not finish the update. " + error.message;
  } finally {
    training = false;
    reports.setUpdating(false);
    controls();
  }
}

get("apply").addEventListener("click", () => applyReview());
get("reset").addEventListener("click", () => {
  if (
    confirm(
      "Clear the reviewed examples and restore the original litter classifier on this device?",
    )
  )
    applyReview(true);
});
window.addEventListener("pagehide", () => {
  generation++;
  stopCamera();
});

get("retryModels").onclick = () => location.reload();

async function start() {
  controls();
  try {
    models = await loadScanner();
    if (models.fallbacks.length) {
      get("modelFallback").textContent =
        "Download unavailable. Using the bundled " +
        models.fallbacks.join(" and ") +
        (models.fallbacks.length === 1 ? " model." : " models.");
      get("modelFallback").hidden = false;
    }
    try {
      feedback = await openFeedback(models.litter, models.litterSource);
    } catch {
      get("ready").title =
        "Browser training storage is unavailable. Manual review is available.";
    }
    get("ready").textContent = feedback ? "Models ready" : "Review only";
    controls();
    await selectPhoto(
      "./assets/photos/scattered.jpg",
      samples.scattered,
      "scattered",
      "Sample",
    );
  } catch (error) {
    get("ready").textContent = "Load failed";
    showError(error.message);
    get("retryModels").hidden = false;
  }
}
start();

window.addEventListener("leave-scanner", () => {
  if (stream || cameraPending) {
    generation++;
    stopCamera();
    showError("Camera stopped. Select a sample or upload a photo to continue.");
  }
});
