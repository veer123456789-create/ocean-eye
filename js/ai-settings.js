import { browserKey, configuration, saveBrowserKey } from "./agent.js";

export function initAiSettings() {
  const form = document.getElementById("aiSettings");
  const input = document.getElementById("openrouterKey");
  const status = document.getElementById("aiSettingsStatus");
  const state = document.getElementById("aiState");
  async function show() {
    input.value = "";
    input.placeholder = browserKey() ? "Key saved · paste a new key to replace it" : "sk-or-…";
    document.getElementById("removeKey").disabled = !browserKey();
    try {
      const { mode, via } = await configuration();
      state.textContent =
        via === "server" ? "Local server key" : mode === "live" ? "Your key" : "Demo rules";
    } catch {
      state.textContent = "Unavailable";
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    const key = input.value.trim();
    if (!key || /\s/.test(key)) {
      status.textContent = "Paste an OpenRouter API key without spaces.";
      return;
    }
    saveBrowserKey(key);
    status.textContent = "Key saved in this browser. Suggest with AI is on.";
    show();
  };
  document.getElementById("removeKey").onclick = () => {
    saveBrowserKey("");
    status.textContent = "Key removed. The app uses demo rules.";
    show();
  };
  show();
}
