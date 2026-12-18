// A separate database keeps existing feedback stores and trained weights intact.
const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("ocean-eye-incidents")
    : null;
export const changes = new EventTarget();
channel?.addEventListener("message", () =>
  changes.dispatchEvent(new Event("change")),
);
let connection;
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("ocean-eye-incidents", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("incidents", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      connection = null;
      throw error;
    });
  return connection;
}
export async function listIncidents() {
  const db = await database();
  return new Promise((resolve, reject) => {
    const req = db.transaction("incidents").objectStore("incidents").getAll();
    req.onsuccess = () =>
      resolve(req.result.sort((a, b) => b.created - a.created));
    req.onerror = () => reject(req.error);
  });
}
async function write(prepare) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("incidents", "readwrite");
    let saved;
    tx.oncomplete = () => {
      if (saved) {
        changes.dispatchEvent(new Event("change"));
        channel?.postMessage(saved.id);
      }
      resolve(saved);
    };
    tx.onabort = () =>
      reject(tx.error || new Error("Could not save this incident."));
    prepare(tx.objectStore("incidents"), (value) => {
      saved = value;
    });
  });
}
export function createIncident(data) {
  const now = Date.now();
  const item = {
    ...data,
    id: "OE-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
    revision: 1,
    created: now,
    updated: now,
    status: "pending",
    history: [{ time: now, text: "Report submitted. Review requested." }],
  };
  return write((store, done) => {
    store.add(item);
    done(item);
  });
}
// Compare inside the write transaction so stale reviews cannot replace a newer decision.
export function transition(item, patch, text) {
  return write((store, done) => {
    const read = store.get(item.id);
    read.onsuccess = () => {
      const latest = read.result;
      if (!latest || latest.revision !== item.revision) return;
      const now = Date.now();
      const next = {
        ...latest,
        ...patch,
        revision: latest.revision + 1,
        updated: now,
        history: [...latest.history, { time: now, text }],
      };
      store.put(next);
      done(next);
    };
  });
}
