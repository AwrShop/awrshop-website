import type { StorageBreakdownItem, StorageReport } from '../types';
import { formatBytes } from './crypto';

const DB_NAME = 'AwrShopDB';
const DB_VERSION = 1;

export const STORE_NAMES = [
  'settings',
  'heroSlides',
  'adBanners',
  'categories',
  'products',
  'reviews',
  'users',
  'orders',
  'cart',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

const STORE_LABELS: Record<StoreName, string> = {
  settings: 'Settings & Logo/QR',
  heroSlides: 'Hero Banners',
  adBanners: 'Ad Banners',
  categories: 'Categories',
  products: 'Products & Photos',
  reviews: 'Customer Reviews',
  users: 'User Accounts',
  orders: 'Orders',
  cart: 'Active Cart',
};

let dbInstance: IDBDatabase | null = null;

export function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (dbInstance) return resolve(dbInstance);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      STORE_NAMES.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      });
    };
    req.onsuccess = (e) => {
      dbInstance = (e.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };
    req.onerror = (e) => reject((e.target as IDBOpenDBRequest).error);
  });
}

export async function idbGetAll<T = unknown>(storeName: StoreName): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T = unknown>(
  storeName: StoreName,
  id: string
): Promise<T | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve((req.result as T) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut<T extends { id: string }>(
  storeName: StoreName,
  value: T
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(value);
    req.onsuccess = () => resolve(value);
    req.onerror = () => reject(req.error);
  });
}

export async function idbReplaceAll<T extends { id: string }>(
  storeName: StoreName,
  items: T[]
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    items.forEach((item) => store.put(item));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(storeName: StoreName, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function idbClear(storeName: StoreName): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Measures ONLY AwrShop's actual stored IndexedDB records and awrshop_* localStorage keys.
 * Does NOT call navigator.storage.estimate(), which inflates usage with browser caches,
 * opaque cross-origin image padding (often 7-22+ MB), and unrelated origin data.
 */
export async function measureAwrShopStorage(): Promise<StorageReport> {
  const encoder = new TextEncoder();
  const breakdown: StorageBreakdownItem[] = [];
  let idbBytes = 0;

  for (const store of STORE_NAMES) {
    try {
      const items = await idbGetAll(store);
      const serialized = JSON.stringify(items);
      const bytes = encoder.encode(serialized).length;
      idbBytes += bytes;
      breakdown.push({
        store,
        label: STORE_LABELS[store],
        bytes,
        count: items.length,
      });
    } catch {
      breakdown.push({
        store,
        label: STORE_LABELS[store],
        bytes: 0,
        count: 0,
      });
    }
  }

  let localStorageBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('awrshop_')) {
        const val = localStorage.getItem(key) || '';
        localStorageBytes += encoder.encode(key + val).length;
      }
    }
  } catch {
    // Ignore storage read restrictions
  }

  const totalBytes = idbBytes + localStorageBytes;
  breakdown.sort((a, b) => b.bytes - a.bytes);

  return {
    totalBytes,
    formatted: formatBytes(totalBytes),
    idbBytes,
    localStorageBytes,
    breakdown,
  };
}
