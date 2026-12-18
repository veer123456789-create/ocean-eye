import { transition } from "./incidents.js";
let settings;
export async function configuration() {
  settings ||= fetch("./runtime-config.json", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok)
        throw new Error("Review service configuration unavailable.");
      const config = await response.json();
      if (!["live", "demo"].includes(config.mode))
        throw new Error("Invalid review configuration.");
      return config;
    })
    .catch((error) => {
      settings = null;
      throw error;
    });
  return settings;
}
async function callAgent(task, data) {
  const response = await fetch("./api/" + task, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("The AI service is unavailable.");
  return response.json();
}
export async function suggest(photo) {
  const config = await configuration();
  if (config.mode === "demo")
    return "I saw visible litter along the shoreline.";
  const result = await callAgent("describe", { photo });
  if (typeof result.description !== "string" || !result.description.trim())
    throw new Error("No suggestion returned.");
  return result.description;
}
function demoReview(item) {
  if (item.remaining === "unknown")
    return {
      status: "clarify",
      reason: "The report does not confirm whether litter remains.",
      question: "Is there still litter at this location?",
    };
  if (item.remaining === "yes" && !(item.coordinates || item.landmark))
    return {
      status: "clarify",
      reason: "The crew needs a location to find the litter.",
      question: "Which landmark or coordinates should the crew visit?",
    };
  if (item.remaining === "no")
    return {
      status: "closed",
      reason: "The volunteer confirmed that everything was collected.",
    };
  return {
    status: "escalated",
    reason: "The volunteer confirmed that litter remains for a cleanup team.",
  };
}
export async function reviewIncident(item) {
  let patch;
  try {
    const { mode } = await configuration();
    const result =
      mode === "demo"
        ? demoReview(item)
        : await callAgent("review", {
            observation: item.observation,
            remaining: item.remaining,
            question: item.question || "",
            reply: item.reply || "",
            hasLocation: !!(item.coordinates || item.landmark),
          });
    if (
      !["clarify", "closed", "escalated"].includes(result.status) ||
      !result.reason?.trim() ||
      (result.status === "clarify" && !result.question?.trim())
    )
      throw new Error("Incomplete review.");
    if (
      result.status === "clarify" &&
      item.reply &&
      item.question === result.question
    ) {
      return transition(
        item,
        {
          status: "manual",
          reason: "The reply needs a coordinator to interpret it.",
          reviewer: "Manual review requested",
        },
        "Clarification received · Sent to coordinator.",
      );
    }
    patch = {
      status: result.status,
      reason: result.reason,
      question: result.question || "",
      reviewer: mode === "demo" ? "Local demo rules" : "OpenRouter agent",
    };
  } catch {
    patch = {
      status: "manual",
      reason: "The review service could not complete this check.",
      reviewer: "Manual review requested",
      question: "",
    };
  }
  return transition(item, patch, patch.reviewer + " · " + patch.reason);
}
