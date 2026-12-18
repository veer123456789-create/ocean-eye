import { showStep } from "./contributor.js";
import { changes, createIncident, listIncidents } from "./incidents.js";
import { configuration, reviewIncident, suggest } from "./agent.js";
import { revealReceipt, refreshBoard } from "./workspace.js";
import { deviceLocation, locationError, parseCoordinates } from "./location.js";

import { createPinPicker } from "./pin-picker.js";

// Project reporting address from the student’s original Ocean Eye site.
const REPORT_EMAIL = "ria.saharan@gmail.com";
// Starting view only. A volunteer must confirm an incident location.
const DEMO_POINT = [18.64173, 72.87257];
const get = (id) => document.getElementById(id);

export function initReports() {
  let map;
  if (window.L) {
    map = L.map("map").setView(DEMO_POINT, 15);
    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles © Esri",
        maxZoom: 18,
      },
    ).addTo(map);
  } else {
    get("map").textContent = "Map unavailable.";
  }

  let point,
    current,
    ticket,
    saving = false,
    generation = 0,
    updating = false;
  let mapPoint = null;
  let selectedMarker;
  const picker = createPinPicker(map, (coordinates) => {
    generation++;
    get("gps").disabled = false;
    // Keep a volunteer's landmark alongside the coordinates. Clear an older numeric fix.
    if (
      point ||
      /^\s*[+-]?[\d.]+\s*,\s*[+-]?[\d.]+\s*$/.test(get("location").value)
    ) {
      get("location").value = "";
    }
    point = null;
    selectedMarker?.remove();
    mapPoint = coordinates;
    selectedMarker = pin(
      coordinates,
      "#176d83",
      "Selected incident location · " + formatPoint(coordinates),
    );
    clearDraft();
    get("location").setCustomValidity("");
    get("pinSummary").hidden = false;
    get("chosenCoords").textContent =
      "Selected pin · " + formatPoint(coordinates);
    get("gpsStatus").textContent =
      "Pin confirmed. You may add a landmark before preparing the report.";
  });

  get("map-section").addEventListener("toggle", () => {
    if (get("map-section").open) map?.invalidateSize();
    else picker.close();
  });

  function formatPoint(coordinates) {
    return coordinates.map((value) => value.toFixed(6)).join(", ");
  }

  function forgetMapPoint() {
    selectedMarker?.remove();
    selectedMarker = null;
    mapPoint = null;
    get("pinSummary").hidden = true;
    get("chosenCoords").textContent = "";
  }

  get("pickPin").addEventListener("click", () => {
    generation++;
    get("gps").disabled = false;
    get("gpsStatus").textContent =
      "Select a location on the map or enter a landmark.";
    get("map-section").open = true;
    map?.invalidateSize();
    picker.open(mapPoint || point);
  });
  get("removePin").addEventListener("click", () => {
    picker.close();
    forgetMapPoint();
    get("location").setCustomValidity("");
    clearDraft();
    get("gpsStatus").textContent =
      "Pin removed. Choose a new location or enter a landmark.";
  });
  function pin(coordinates, color, title) {
    if (!map) return;
    const text = document.createElement("span");
    text.textContent = title;
    return L.circleMarker(coordinates, { radius: 8, color, fillOpacity: 0.8 })
      .addTo(map)
      .bindPopup(text);
  }

  const incidentPins = new Map();
  async function refreshPins() {
    if (!map) return;
    try {
      for (const record of await listIncidents()) {
        if (record.coordinates && !incidentPins.has(record.id))
          incidentPins.set(
            record.id,
            pin(
              record.coordinates,
              "#c85b43",
              record.id + " · " + record.location,
            ),
          );
      }
    } catch {
      /* The receipt panel displays storage errors. */
    }
  }
  changes.addEventListener("change", refreshPins);
  refreshPins();
  function clearDraft() {
    ticket = null;
    syncActions();
    get("shareReceipt").hidden = true;
    get("copyStatus").textContent = "";
    get("copyReport").disabled = true;
    get("email").hidden = true;
    get("email").removeAttribute("href");
    get("reportStatus").textContent = "";
  }

  function clear() {
    generation++;
    picker.close();
    forgetMapPoint();
    current = null;
    syncActions();
    point = null;
    get("remaining").value = "unknown";
    get("map-section").open = false;
    clearDraft();
    get("reportForm").hidden = true;
    get("location").value = "";
    get("observation").value = "";
    get("location").setCustomValidity("");
    get("gpsStatus").textContent =
      "Use device GPS when you are at the incident location, or type a landmark or coordinates.";
    get("zone").selectedIndex = 0;
    get("gps").disabled = false;
    get("reportHint").textContent =
      "Reporting opens when a still shoreline photo is classified as visible litter.";
  }

  function syncActions() {
    const disabled = updating || !current;
    get("startReport").disabled = disabled;
    get("reportStepButton").disabled = disabled;
    get("submitReport").disabled = disabled || saving || !!ticket;
    get("reportForm").inert = disabled;
  }

  function setUpdating(value) {
    updating = value;
    if (value) picker.close();
    syncActions();
  }

  function show(name, result, humanLabel) {
    const scores = result.scores;
    const modelFoundLitter = scores[1] > scores[0];
    if (!modelFoundLitter || humanLabel === 0) {
      clear();
      get("reportHint").textContent =
        humanLabel === 0
          ? "The volunteer marked this photo as having no obvious litter."
          : "Reporting requires a visible-litter prediction for this photo.";
      return;
    }
    current = { name, result, humanLabel };
    get("cropPreview").src = result.view.toDataURL("image/jpeg", 0.88);
    syncActions();
    get("reportForm").hidden = false;
    get("reportHint").textContent =
      humanLabel === 1
        ? "Volunteer confirmed visible litter. Prepare a report for a coordinator."
        : "Possible visible litter. Check the photo and its location before preparing a report.";
  }

  function startReport() {
    if (updating || !current) return;
    if (ticket) {
      const eligiblePhoto = current;
      clear();
      current = eligiblePhoto;
      syncActions();
      get("reportForm").hidden = false;
      get("reportHint").textContent =
        "Prepare a new draft for this litter finding.";
    }
    showStep("report");
    get("observation").focus();
  }
  get("startReport").addEventListener("click", startReport);

  get("gps").addEventListener("click", async () => {
    picker.close();
    const request = ++generation;
    const stillCurrent = () => request === generation;
    get("gps").disabled = true;
    get("gpsStatus").textContent =
      "Requesting device location. Allow location access if prompted.";
    try {
      const { coords } = await deviceLocation(stillCurrent, () => {
        get("gpsStatus").textContent =
          "Trying again for a fresh device position…";
      });
      if (!stillCurrent()) return;
      const values = [coords.latitude, coords.longitude];
      if (!values.every(Number.isFinite))
        throw new Error("The device returned an invalid position.");
      forgetMapPoint();
      point = values;
      clearDraft();
      get("location").setCustomValidity("");
      get("location").value = point.map((value) => value.toFixed(5)).join(", ");
      const accuracy = Number.isFinite(coords.accuracy)
        ? " Estimated accuracy " + Math.round(coords.accuracy) + " m."
        : "";
      get("gpsStatus").textContent =
        "Device position added." +
        accuracy +
        " Check that it matches the incident.";
      map?.setView(point, 13);
    } catch (error) {
      if (stillCurrent())
        get("gpsStatus").textContent =
          locationError(error) + (map ? " Or select Drop a pin on map." : "");
    } finally {
      if (stillCurrent()) get("gps").disabled = false;
    }
  });

  get("location").addEventListener("input", () => {
    generation++;
    picker.close();
    point = null;
    get("gps").disabled = false;
    get("location").setCustomValidity("");
    get("gpsStatus").textContent = mapPoint
      ? "Landmark will be included with the selected pin."
      : "Using the location you entered.";
    clearDraft();
  });
  get("observation").addEventListener("input", clearDraft);
  get("zone").addEventListener("change", clearDraft);
  let suggestionHint = "You can write your own observation.";
  const showAiMode = () =>
    configuration()
      .then((config) => {
        const live = config.mode === "live";
        get("suggest").textContent = live ? "Suggest with AI" : "Suggest wording";
        suggestionHint = live
          ? "Suggest with AI sends the 224-pixel photo crop to OpenRouter. Review the wording before submitting."
          : "Local demo template. Edit it to match what you saw. Add an OpenRouter key on Configuration to use AI.";
        get("suggestHint").textContent = suggestionHint;
        get("triageHint").textContent = live
          ? "On submission, the agent reviews your description and litter status through OpenRouter."
          : "Local demo rules review the litter status you choose.";
      })
      .catch(() => {
        get("suggestHint").textContent =
          "Write your observation below. AI setup unavailable.";
      });
  showAiMode();
  window.addEventListener("ai-settings", showAiMode);
  get("suggest").addEventListener("click", async () => {
    const source = current,
      before = get("observation").value;
    if (!source || updating) return;
    const button = get("suggest");
    button.disabled = true;
    try {
      const draft = await suggest(
        source.result.view.toDataURL("image/jpeg", 0.85),
      );
      if (current === source && get("observation").value === before) {
        get("observation").value = draft;
        clearDraft();
        get("suggestHint").textContent =
          suggestionHint + " Check the suggested wording.";
      }
    } catch {
      if (current === source)
        get("suggestHint").textContent =
          "Suggestion unavailable. Write your own observation to continue.";
    } finally {
      button.disabled = false;
    }
  });
  get("remaining").addEventListener("change", clearDraft);
  get("reportForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (updating || saving || !current || ticket || get("reportForm").hidden)
      return;
    if (picker.active) {
      get("reportStatus").textContent =
        "Choose Use this pin or Cancel on the map before preparing the report.";
      get("map-section").scrollIntoView({ block: "center" });
      return;
    }
    const label = get("location").value.trim();
    let location = label || "Location unconfirmed";
    let coordinates;
    try {
      const typedPoint = parseCoordinates(label);
      if (
        typedPoint &&
        mapPoint &&
        formatPoint(typedPoint) !== formatPoint(mapPoint)
      ) {
        throw new Error(
          "Remove the selected pin to use these typed coordinates, or enter a landmark.",
        );
      }
      coordinates = mapPoint || point || typedPoint;
      if (mapPoint)
        location = [typedPoint ? "" : label, "Map pin " + formatPoint(mapPoint)]
          .filter(Boolean)
          .join(" · ");
    } catch (error) {
      get("location").setCustomValidity(error.message);
      get("location").reportValidity();
      return;
    }
    const observation = get("observation").value.trim();
    if (!observation) {
      get("observation").focus();
      return;
    }
    const source = current;
    const data = {
      source: source.name,
      photo: source.result.view.toDataURL("image/jpeg", 0.88),
      shoreline: source.result.score,
      litter: source.result.scores[1],
      volunteerConfirmed: source.humanLabel === 1,
      observation,
      remaining: get("remaining").value,
      zone: get("zone").value,
      location,
      coordinates: coordinates || null,
      landmark: label,
    };
    saving = true;
    syncActions();
    try {
      const item = await createIncident(data);
      const review = reviewIncident(item);
      if (current === source) {
        ticket = [
          item.id,
          source.name,
          observation,
          data.zone,
          location,
          "Litter remaining: " + data.remaining,
        ].join("\n");
        get("shareReceipt").hidden = false;
        get("copyReport").disabled = false;
        get("email").href =
          "mailto:" +
          REPORT_EMAIL +
          "?subject=" +
          encodeURIComponent("Ocean Eye " + item.id) +
          "&body=" +
          encodeURIComponent(ticket);
        get("email").hidden = false;
        get("reportStatus").textContent = item.id + " saved in this browser.";
      }
      await refreshBoard();
      if (!document.getElementById("contributor").hidden)
        revealReceipt(item.id);
      await review;
    } catch {
      get("reportStatus").textContent = ticket
        ? "Report saved. Check the receipt for review status."
        : "Could not save the report. Check browser storage and try again.";
    } finally {
      saving = false;
      syncActions();
    }
  });

  get("copyReport").addEventListener("click", async () => {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket);
      get("copyStatus").textContent = "Draft copied.";
    } catch {
      get("copyStatus").textContent = ticket;
    }
  });
  clear();
  function withdraw() {
    clear();
    get("reportHint").textContent =
      "The volunteer marked this photo as uncertain.";
  }

  return { clear, show, withdraw, setUpdating };
}
