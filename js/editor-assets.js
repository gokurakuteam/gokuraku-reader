// Store large assets locally, outside the localStorage quota.
window.editorAsset = async (key, value) => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('gokuraku-editor-assets', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('assets');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('assets', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('assets');
      const request = value === undefined ? store.get(key) : value === null ? store.delete(key) : store.put(value, key);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
};
