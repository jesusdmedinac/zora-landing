import type { ChatTurn, GarageCategory, GarageMemory } from './types';

const DB_NAME = 'zora_garage_vault_v1';
const DB_VERSION = 1;
const STORE_MEMORIES = 'memories';
const STORE_MESSAGES = 'messages';
const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MEMORIES)) {
          db.createObjectStore(STORE_MEMORIES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
          db.createObjectStore(STORE_MESSAGES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

export async function getActiveVehicle(): Promise<string> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('activeVehicle');
      req.onsuccess = () => resolve((req.result?.value as string) || 'Tu vehículo');
      req.onerror = () => resolve('Tu vehículo');
    });
  } catch {
    return 'Tu vehículo';
  }
}

export async function setActiveVehicle(name: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key: 'activeVehicle', value: name.trim() || 'Tu vehículo' });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listMemories(): Promise<GarageMemory[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_MEMORIES, 'readonly');
      const req = tx.objectStore(STORE_MEMORIES).getAll();
      req.onsuccess = () => {
        const items = (req.result as GarageMemory[]) || [];
        resolve(items.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function addMemory(category: GarageCategory, content: string): Promise<GarageMemory> {
  const clean = content.trim();
  const existing = await listMemories();
  const duplicate = existing.find((m) => m.content.toLowerCase() === clean.toLowerCase());
  if (duplicate) return duplicate;

  const entry: GarageMemory = {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    category,
    content: clean,
    createdAt: Date.now(),
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    tx.objectStore(STORE_MEMORIES).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return entry;
}

export async function deleteMemory(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MEMORIES, 'readwrite');
    tx.objectStore(STORE_MEMORIES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listMessages(): Promise<ChatTurn[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_MESSAGES, 'readonly');
      const req = tx.objectStore(STORE_MESSAGES).getAll();
      req.onsuccess = () => {
        const items = (req.result as ChatTurn[]) || [];
        resolve(items.sort((a, b) => a.createdAt - b.createdAt));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveMessage(turn: ChatTurn): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MESSAGES, 'readwrite');
    tx.objectStore(STORE_MESSAGES).put(turn);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportVaultJson(): Promise<string> {
  const [activeVehicle, memories, messages] = await Promise.all([
    getActiveVehicle(),
    listMemories(),
    listMessages(),
  ]);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      product: 'Zora Community Web',
      activeVehicle,
      memories,
      messages,
    },
    null,
    2,
  );
}

export async function clearVault(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_MEMORIES, STORE_MESSAGES, STORE_META], 'readwrite');
    tx.objectStore(STORE_MEMORIES).clear();
    tx.objectStore(STORE_MESSAGES).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
