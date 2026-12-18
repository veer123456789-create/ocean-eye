// The three steps use the same form and photo, so going back preserves a draft.
export function showStep(step) {
  if (step === "report" && document.getElementById("reportStepButton").disabled)
    return;
  for (const panel of document.querySelectorAll("[data-panel]")) {
    panel.hidden = panel.dataset.panel !== step;
  }
  for (const button of document.querySelectorAll("[data-step]")) {
    if (button.dataset.step === step)
      button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
  if (step !== "photo") window.dispatchEvent(new Event("leave-scanner"));
  const active = document.querySelector('[data-step][aria-current="step"]');
  active.focus({ preventScroll: true });
  active.scrollIntoView({ block: "nearest" });
  window.dispatchEvent(new Event("resize"));
}
export function initSteps() {
  for (const button of document.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => showStep(button.dataset.step));
  }
}
