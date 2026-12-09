import { openDB } from 'idb';
import { emptySnapshot, isCurrentSnapshot, parseStoredSnapshot, pickNewer, sanitizeSnapshot } from './snapshot.ts';
import type { Snapshot } from './types.ts';

const DB_NAME = 'kakeibo';
const STORE = 'kv';
const KEY = 'snapshot';
export const IDB_VERSION = 2;
export const LOCAL_SNAPSHOT_KEY = 'kakeibo-snapshot';

function open() {
  return openDB(DB_NAME, IDB_VERSION, {
    async upgrade(database, oldVersion, _newVersion, transaction) {
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
      if (oldVersion < 1 || oldVersion >= IDB_VERSION) return;
      const store = transaction.objectStore(STORE);
      const existing: unknown = await store.get(KEY);
      if (existing == null || isCurrentSnapshot(existing)) return;
      try {
        await store.put(sanitizeSnapshot(existing), KEY);
      } catch {
        /* The reader migrates the same value if this rewrite cannot finish. */
      }
    },
  });
}

async function readIdb(): Promise<{ snapshot: Snapshot | null; stale: boolean }> {
  const database = await open();
  const value: unknown = await database.get(STORE, KEY);
  if (value === undefined || value === null) return { snapshot: null, stale: false };
  return { snapshot: sanitizeSnapshot(value), stale: !isCurrentSnapshot(value) };
}

async function writeIdb(snapshot: Snapshot): Promise<void> {
  const database = await open();
  await database.put(STORE, snapshot, KEY);
}

function readLocal(): { snapshot: Snapshot | null; stale: boolean } {
  if (typeof localStorage === 'undefined') return { snapshot: null, stale: false };
  const raw = localStorage.getItem(LOCAL_SNAPSHOT_KEY);
  if (!raw) return { snapshot: null, stale: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { snapshot: null, stale: false };
  }
  const snapshot = parseStoredSnapshot(raw);
  return { snapshot, stale: snapshot !== null && !isCurrentSnapshot(parsed) };
}

function writeLocal(snapshot: Snapshot): void {
  localStorage.setItem(LOCAL_SNAPSHOT_KEY, JSON.stringify(snapshot));
}

export async function loadSnapshot(): Promise<{ snapshot: Snapshot; warning?: string }> {
  let idbSnapshot: Snapshot | null = null;
  let idbStale = false;
  let idbFailed = false;
  try {
    const read = await readIdb();
    idbSnapshot = read.snapshot;
    idbStale = read.stale;
  } catch {
    idbFailed = true;
  }

  let localSnapshot: Snapshot | null = null;
  let localStale = false;
  try {
    const read = readLocal();
    localSnapshot = read.snapshot;
    localStale = read.stale;
  } catch {
    localSnapshot = null;
  }

  const chosen = pickNewer(idbSnapshot, localSnapshot);
  const snapshot = chosen ?? emptySnapshot();

  if (chosen) {
    if (!idbFailed && (idbStale || idbSnapshot?.updatedAt !== snapshot.updatedAt)) {
      try {
        await writeIdb(snapshot);
      } catch {
        /* The other copy is still there. */
      }
    }
    if (localStale || localSnapshot?.updatedAt !== snapshot.updatedAt) {
      try {
        writeLocal(snapshot);
      } catch {
        /* The other copy is still there. */
      }
    }
  }

  return {
    snapshot,
    warning: idbFailed
      ? 'The browser database did not open. Using the copy stored beside it on this device.'
      : undefined,
  };
}

export async function saveSnapshot(snapshot: Snapshot): Promise<void> {
  const clean = sanitizeSnapshot(snapshot);
  let saved = false;
  try {
    writeLocal(clean);
    saved = true;
  } catch {
    /* Try the database before giving up. */
  }
  try {
    await writeIdb(clean);
    saved = true;
  } catch {
    /* The local copy may still have succeeded. */
  }
  if (!saved) throw new Error('Could not save on this device.');
}
