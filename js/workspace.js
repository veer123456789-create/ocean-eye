import { changes, listIncidents, transition } from "./incidents.js";
import { showStep } from "./contributor.js";
import { parseCoordinates } from "./location.js";
import { reviewIncident } from "./agent.js";
const $ = (id) => document.getElementById(id);
const labels = {
  pending: "Review in progress",
  clarify: "Details requested",
  escalated: "Escalated",
  manual: "Needs review",
  assigned: "Team assigned",
  closed: "Closed",
};
const action = (item) => ["escalated", "manual"].includes(item.status);
const date = (time) =>
  new Date(time).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
let lastSnapshot;
let items = [],
  selected,
  generation = 0,
  recovery;
function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function badge(item) {
  return element("span", labels[item.status], "badge " + item.status);
}
function timeline(item) {
  const list = element("ol", null, "timeline");
  for (const event of item.history) {
    const row = element("li", event.text);
    row.prepend(element("small", date(event.time)));
    list.append(row);
  }
  return list;
}
function selectField(label, values) {
  const wrapper = element("label", label);
  const select = document.createElement("select");
  for (const [value, name] of values) select.add(new Option(name, value));
  wrapper.append(select);
  return { wrapper, select };
}
function taskButton(label, fn, primary = false) {
  const button = element("button", label, primary ? "primary" : "");
  button.type = "button";
  button.onclick = async () => {
    button.disabled = true;
    try {
      await fn();
    } catch {
      window.alert(
        "Could not save this change. Reopen the incident and try again.",
      );
    } finally {
      button.disabled = false;
    }
  };
  return button;
}
function receipts() {
  const list = $("receiptList");
  const opened = new Set(
    [...list.querySelectorAll("details[open]")].map((el) => el.dataset.id),
  );
  list.replaceChildren();
  if (!items.length)
    list.append(
      element("p", "Your submitted reports and team updates will appear here."),
    );
  for (const item of items) {
    const card = element("details", null, "receipt");
    card.dataset.id = item.id;
    const summary = element("summary", item.id + " · " + item.location);
    summary.append(badge(item));
    card.append(summary);
    if (item.team)
      card.append(
        element(
          "p",
          "Assigned to " +
            item.team +
            " · " +
            date(item.assignedAt) +
            " · Demo dispatch",
          "assignment",
        ),
      );
    card.append(element("p", item.observation));
    if (item.status === "clarify") {
      const label = element("label", item.question);
      const reply = element("textarea");
      reply.maxLength = 600;
      reply.rows = 2;
      label.append(reply);
      const field = selectField("Litter remaining", [
        ["unknown", "Unsure"],
        ["yes", "Yes, litter remains"],
        ["no", "No, everything was collected"],
      ]);
      field.select.value = item.remaining;
      const locationLabel = element(
        "label",
        "Add an incident landmark or coordinates",
      );
      const locationInput = element("input");
      locationInput.maxLength = 160;
      locationLabel.append(locationInput);
      locationLabel.hidden = !!(item.landmark || item.coordinates);
      card.append(
        label,
        locationLabel,
        field.wrapper,
        taskButton(
          "Send clarification",
          async () => {
            const answer = reply.value.trim();
            const landmark = locationInput.value.trim();
            if (!answer && !landmark && field.select.value === "unknown") {
              reply.setCustomValidity(
                "Add an answer or choose a litter status.",
              );
              reply.reportValidity();
              reply.setCustomValidity("");
              return;
            }
            const remaining = field.select.value;
            let locationPatch = {};
            if (landmark) {
              try {
                locationPatch = {
                  landmark,
                  location: landmark,
                  coordinates: parseCoordinates(landmark),
                };
              } catch (error) {
                locationInput.setCustomValidity(error.message);
                locationInput.reportValidity();
                locationInput.setCustomValidity("");
                return;
              }
            }
            const next = await transition(
              item,
              { ...locationPatch, reply: answer, remaining, status: "pending" },
              "Contributor replied · " +
                [answer, landmark, field.select.selectedOptions[0].text]
                  .filter(Boolean)
                  .join(" · "),
            );
            if (next) await reviewIncident(next);
          },
          true,
        ),
      );
    }
    card.append(timeline(item));
    card.open = opened.has(item.id) || item.id === selectedReceipt;
    list.append(card);
  }
}
let selectedReceipt;
export function revealReceipt(id) {
  selectedReceipt = id;
  receipts();
  showStep("receipts");
}
function queue() {
  const filter = $("statusFilter").value;
  const query = $("queueSearch").value.toLowerCase().trim();
  const visible = items.filter(
    (item) =>
      (filter === "all" ||
        (filter === "action"
          ? action(item)
          : ["closed", "assigned"].includes(item.status))) &&
      (item.id + " " + item.location).toLowerCase().includes(query),
  );
  if (!visible.some((item) => item.id === selected)) selected = visible[0]?.id;
  $("queueList").replaceChildren();
  for (const item of visible) {
    const button = element("button", null, "case-link");
    button.setAttribute("aria-pressed", String(selected === item.id));
    button.append(
      element("small", item.id),
      element("strong", item.location),
      badge(item),
    );
    button.onclick = () => {
      selected = item.id;
      queue();
    };
    $("queueList").append(button);
  }
  if (!visible.length)
    $("queueList").append(element("p", "No matching reports."));
  const detail = $("caseDetail"),
    item = visible.find((row) => row.id === selected);
  detail.replaceChildren();
  if (!item) {
    const empty = element("div", null, "empty-case");
    empty.append(
      element("span", "⌖"),
      element("h2", "No case selected"),
      element(
        "p",
        "Submit a sighting from Contributor or choose another queue filter.",
      ),
    );
    detail.append(empty);
    return;
  }
  const header = element("div", null, "panel-heading");
  header.append(element("h2", item.id), badge(item));
  const img = element("img", null, "evidence");
  img.src = item.photo;
  img.alt = "Shoreline image crop submitted with this report";
  detail.append(
    header,
    img,
    element("h3", item.location),
    element("p", item.zone + " · " + date(item.created)),
    element("p", item.observation, "quote"),
    element(
      "small",
      "Shoreline score " +
        Math.round(item.shoreline * 100) +
        "% · Litter score " +
        Math.round(item.litter * 100) +
        "%",
    ),
  );
  if (item.coordinates)
    detail.append(
      element(
        "p",
        "Incident pin · " +
          item.coordinates.map((v) => v.toFixed(5)).join(", "),
      ),
    );
  detail.append(
    element(
      "p",
      "Volunteer review · " +
        (item.volunteerConfirmed
          ? "Visible litter confirmed"
          : "Model suggestion only"),
    ),
    element(
      "p",
      "Litter remaining · " +
        { unknown: "Unsure", yes: "Yes", no: "No" }[item.remaining],
    ),
  );
  if (item.reply)
    detail.append(element("p", "Contributor reply · " + item.reply));
  if (item.reason)
    detail.append(element("h3", item.reviewer), element("p", item.reason));
  if (action(item)) {
    const teams = selectField("Demo cleanup team", [
      ["Alibag Beach Team", "Alibag Beach Team"],
      ["Kihim Beach Team", "Kihim Beach Team"],
      ["Versova Beach Team", "Versova Beach Team"],
    ]);
    const assign = taskButton(
      "Approve & assign team",
      () =>
        transition(
          item,
          {
            status: "assigned",
            team: teams.select.value,
            assignedAt: Date.now(),
          },
          "Demo dispatch · Assigned to " + teams.select.value,
        ),
      true,
    );
    const note = element("label", "Question or reason for closing");
    const input = element("textarea");
    input.maxLength = 500;
    input.rows = 2;
    note.append(input);
    async function resolve(status) {
      const text = input.value.trim();
      if (!text) {
        input.setCustomValidity("Add a short message for the contributor.");
        input.reportValidity();
        input.setCustomValidity("");
        return;
      }
      await transition(
        item,
        {
          status,
          reason: text,
          question: status === "clarify" ? text : "",
          reviewer: "Coordinator",
        },
        "Coordinator · " + text,
      );
    }
    const buttons = element("div", null, "actions");
    buttons.append(
      taskButton("Ask contributor", () => resolve("clarify")),
      taskButton("Close report", () => resolve("closed")),
    );
    const otherActions = element("details", null, "fold");
    otherActions.append(
      element("summary", "Ask a question or close this report"),
      note,
      buttons,
    );
    detail.append(teams.wrapper, assign, otherActions);
  }
  if (item.team)
    detail.append(
      element(
        "p",
        "Assigned to " + item.team + " · Demo dispatch",
        "assignment",
      ),
    );
  const history = element("details", null, "fold");
  history.append(element("summary", "Incident timeline"), timeline(item));
  detail.append(history);
}
export async function refreshBoard() {
  const request = ++generation;
  try {
    const latest = await listIncidents();
    if (request !== generation) return;
    const snapshot = latest
      .map((item) => item.id + "/" + item.revision)
      .join("|");
    if (snapshot === lastSnapshot) return;
    lastSnapshot = snapshot;
    items = latest;
    receipts();
    queue();
    clearTimeout(recovery);
    const pending = items
      .filter((row) => row.status === "pending")
      .sort((a, b) => a.updated - b.updated)[0];
    if (pending)
      recovery = setTimeout(
        () =>
          transition(
            pending,
            {
              status: "manual",
              reviewer: "Manual review requested",
              reason: "Review was interrupted before completion.",
            },
            "Interrupted review sent to coordinator.",
          ).catch(() => {}),
        Math.max(0, pending.updated + 40000 - Date.now()),
      );
  } catch {
    $("receiptList").textContent =
      "Browser storage is unavailable. Enable site storage to save receipts.";
    $("caseDetail").textContent = "Could not load incidents from this browser.";
  }
}
export function initBoard() {
  $("statusFilter").onchange = queue;
  $("queueSearch").oninput = queue;
  changes.addEventListener("change", refreshBoard);
  window.addEventListener("focus", () => {
    if (location.hash && location.hash !== "#home") refreshBoard();
  });
}
