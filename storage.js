// Minimal IndexedDB wrapper for persisting user's loaded .xmp presets locally

const DB_NAME = 'xmp2lut-db';
const DB_VERSION = 1;
const STORE = 'presets';

/**
 * Open (or upgrade) the local IndexedDB database for saved presets.
 * @returns {Promise<IDBDatabase>}
 */
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Load all persisted preset records sorted newest-first.
 * @returns {Promise<Array<{id: string, name: string, group: string, source: string, xml: string, addedAt: number}>>}
 */
export async function loadAllPresets() {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const rows = req.result || [];
        rows.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

/**
 * Persist one or more preset records in IndexedDB.
 * @param {Array<{id: string, name: string, group: string, source: string, xml: string, addedAt?: number}>} records
 * @returns {Promise<void>}
 */
export async function savePresets(records) {
  if (!records || !records.length) return;
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      for (const rec of records) {
        store.put({
          id: rec.id,
          name: rec.name,
          group: rec.group,
          source: rec.source,
          xml: rec.xml,
          addedAt: rec.addedAt || Date.now()
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage quota / private mode errors gracefully
  }
}

/**
 * Delete a single persisted preset by its ID.
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deletePresetById(id) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

/**
 * Remove all persisted presets from IndexedDB.
 * @returns {Promise<void>}
 */
export async function clearAllPresets() {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}
