// Persistent IndexedDB storage for:
// 1. Draft clip recovery (record-draft / ask-draft / beta-probe-draft)
// 2. Full Offline Voice Note Queue — save multiple voice notes without a network
//    and process them later when connectivity returns.

import type { LangCode } from "./languages";

const DB_NAME = "aasaan-offline-v2";
const CLIP_STORE = "clips";
const QUEUE_STORE = "repair_queue";

export interface SavedClip {
  key: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  createdAt: number;
}

export interface OfflineRepairNote {
  id: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  machineId: string;
  machineName: string;
  language: LangCode;
  consentGiven: boolean;
  createdAt: number;
  status: "queued" | "processing" | "failed";
  lastError?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CLIP_STORE)) {
        db.createObjectStore(CLIP_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// --- Single draft clip helpers ---
export async function saveClipOffline(clip: SavedClip): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CLIP_STORE, "readwrite");
      tx.objectStore(CLIP_STORE).put(clip);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal in private browsing
  }
}

export async function loadClipOffline(key: string): Promise<SavedClip | null> {
  try {
    const db = await openDb();
    return await new Promise<SavedClip | null>((resolve, reject) => {
      const tx = db.transaction(CLIP_STORE, "readonly");
      const req = tx.objectStore(CLIP_STORE).get(key);
      req.onsuccess = () => resolve((req.result as SavedClip) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearClipOffline(key: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CLIP_STORE, "readwrite");
      tx.objectStore(CLIP_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

// --- Multi-note Offline Recording Queue ---
export async function enqueueOfflineNote(
  note: Omit<OfflineRepairNote, "id" | "createdAt" | "status">
): Promise<OfflineRepairNote> {
  const entry: OfflineRepairNote = {
    ...note,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    status: "queued",
  };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(QUEUE_STORE, "readwrite");
    tx.objectStore(QUEUE_STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  dispatchQueueEvent();
  return entry;
}

export async function listOfflineNotes(): Promise<OfflineRepairNote[]> {
  try {
    const db = await openDb();
    const list = await new Promise<OfflineRepairNote[]>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readonly");
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => resolve((req.result as OfflineRepairNote[]) || []);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function updateOfflineNoteStatus(
  id: string,
  status: OfflineRepairNote["status"],
  lastError?: string
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      const store = tx.objectStore(QUEUE_STORE);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const cur = getReq.result as OfflineRepairNote | undefined;
        if (cur) {
          store.put({ ...cur, status, lastError });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    dispatchQueueEvent();
  } catch {
    // ignore
  }
}

export async function deleteOfflineNote(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, "readwrite");
      tx.objectStore(QUEUE_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    dispatchQueueEvent();
  } catch {
    // ignore
  }
}

function dispatchQueueEvent() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("aasaan-offline-queue-changed"));
  }
}
