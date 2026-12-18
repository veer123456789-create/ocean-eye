import { initAiSettings } from "./ai-settings.js";
import { initModelSettings } from "./model-sources.js";
import { initSteps } from "./contributor.js";
import { initBoard, refreshBoard } from "./workspace.js";
const pages = ["home", "contributor", "coordinator", "configuration"];
let scanner;
async function route() {
  const slug = location.hash.slice(1);
  const active = pages.includes(slug) ? slug : "home";
  for (const id of pages) document.getElementById(id).hidden = id !== active;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = "Ocean Eye · " + active[0].toUpperCase() + active.slice(1);
  document.getElementById("main-content").focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (active === "contributor") {
    scanner ||= import("./app.js");
    await scanner;
    window.dispatchEvent(new Event("resize"));
  } else window.dispatchEvent(new Event("leave-scanner"));
  if (active === "contributor" || active === "coordinator")
    await refreshBoard();
}
document.getElementById("howLink").onclick = () =>
  document.getElementById("guide").focus();
initAiSettings();
initModelSettings();
initSteps();
document.getElementById("skip").onclick = (event) => {
  event.preventDefault();
  document.getElementById("main-content").focus();
};
initBoard();
window.addEventListener("hashchange", route);
route();
