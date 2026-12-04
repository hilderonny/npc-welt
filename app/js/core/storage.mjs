// Ablage des aktuellen Spielstands in IndexedDB (nur ein Eintrag „current“).
const DB = 'npc-welt';
const STORE = 'saves';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const loadCurrent = () => run('readonly', (s) => s.get('current'));
export const saveCurrent = (save) => run('readwrite', (s) => s.put(save, 'current'));
export const clearCurrent = () => run('readwrite', (s) => s.delete('current'));
