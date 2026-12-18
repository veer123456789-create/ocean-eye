// These two defaults travel with the student's site. Edits on Configuration apply to this browser.
export const defaultSources = {
  shoreline: new URL("../models/shoreline/", import.meta.url).href,
  litter: "https://teachablemachine.withgoogle.com/models/dI3CEUEt1/",
};
const storageKey = "ocean-eye:model-sources:v1";

function modelFolder(value) {
  const url = new URL(value.trim());
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      "Use an HTTPS model folder URL, or a localhost URL for testing.",
    );
  url.pathname = url.pathname
    .replace(/\/(model|metadata)\.json$/, "")
    .replace(/\/?$/, "/");
  return url.href;
}

export function modelSources() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return {
      shoreline: modelFolder(saved?.shoreline || defaultSources.shoreline),
      litter: modelFolder(saved?.litter || defaultSources.litter),
    };
  } catch {
    return { ...defaultSources };
  }
}

export function initModelSettings() {
  const form = document.getElementById("modelSettings");
  const { shoreline, litter } = form.elements;
  const status = document.getElementById("modelSettingsStatus");
  function fill(sources) {
    shoreline.value = sources.shoreline;
    litter.value = sources.litter;
  }
  fill(modelSources());
  document.getElementById("defaultModels").onclick = () => {
    fill(defaultSources);
    status.textContent = "Defaults selected. Choose Use these models to apply.";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const overrides = {};
      for (const field of [shoreline, litter]) {
        const source = modelFolder(field.value);
        if (source !== defaultSources[field.name])
          overrides[field.name] = source;
      }
      if (Object.keys(overrides).length)
        localStorage.setItem(storageKey, JSON.stringify(overrides));
      else localStorage.removeItem(storageKey);
      // A new document releases the previous pair and reloads the matching local revision.
      history.replaceState(null, "", "#contributor");
      location.reload();
    } catch (error) {
      status.textContent = "Could not apply model sources. " + error.message;
    }
  };
}
