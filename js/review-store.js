export function openReviewStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ocean-eye-human-review', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('models');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Compare revisions inside the write transaction, so two tabs cannot
// overwrite each other's reviews. Save weights and labels together.
export function checkpoint(db, key, next, expectedRevision) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('models', next ? 'readwrite' : 'readonly');
    const store = tx.objectStore('models');
    const read = store.get(key);
    let record,
      conflict = false;
    read.onsuccess = () => {
      record = read.result;
      if (!next) return;
      if ((record?.revision ?? 0) !== expectedRevision) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put(next, key);
    };
    tx.oncomplete = () => resolve(record);
    tx.onabort = () =>
      reject(
        conflict
          ? new Error('Another tab updated the model. Reload this page before reviewing again.')
          : tx.error,
      );
    tx.onerror = () => reject(tx.error);
  });
}
