import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';

interface OcrPage {
  pageNumber: number;
  markdown: string;
}

export interface StoredPdf {
  hash: string;
  name: string;
  data: ArrayBuffer;
  ocrResult: {
    pages: OcrPage[];
    totalPages: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface PdfDB extends DBSchema {
  pdfs: {
    key: string;
    value: StoredPdf;
    indexes: { 'by-date': string };
  };
}

const DB_NAME = 'secretary-bird-pdfs';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PdfDB>> | null = null;

function getDB(): Promise<IDBPDatabase<PdfDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PdfDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore('pdfs', { keyPath: 'hash' });
        store.createIndex('by-date', 'updatedAt');
      },
      blocked() {
        console.warn('Database upgrade blocked by another tab');
      },
      blocking() {
        console.warn('This tab is blocking database upgrade');
      },
      terminated() {
        console.warn('Database connection terminated unexpectedly');
        // Clear the cached promise so we can reconnect
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

// Helper to handle connection errors and retry
async function withRetry<T>(
  operation: (db: IDBPDatabase<PdfDB>) => Promise<T>,
  retries = 1
): Promise<T> {
  try {
    const db = await getDB();
    return await operation(db);
  } catch (error) {
    // If connection is closing/closed and we have retries left, clear cache and retry
    if (
      retries > 0 &&
      error instanceof Error &&
      (error.message.includes('connection is closing') ||
        error.message.includes('database connection'))
    ) {
      console.warn('Database connection error, retrying...', error.message);
      dbPromise = null;
      return withRetry(operation, retries - 1);
    }
    throw error;
  }
}

export async function savePdf(
  hash: string,
  name: string,
  data: ArrayBuffer,
  ocrResult: StoredPdf['ocrResult'] = null
): Promise<StoredPdf> {
  return withRetry(async (db) => {
    const now = new Date().toISOString();

    // Check if PDF already exists
    const existing = await db.get('pdfs', hash);

    const pdf: StoredPdf = {
      hash,
      name,
      data,
      ocrResult: ocrResult || existing?.ocrResult || null,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    await db.put('pdfs', pdf);
    return pdf;
  });
}

export async function updatePdfOcr(
  hash: string,
  ocrResult: StoredPdf['ocrResult']
): Promise<void> {
  return withRetry(async (db) => {
    const existing = await db.get('pdfs', hash);

    if (!existing) {
      throw new Error('PDF not found');
    }

    existing.ocrResult = ocrResult;
    existing.updatedAt = new Date().toISOString();
    await db.put('pdfs', existing);
  });
}

export async function getPdf(hash: string): Promise<StoredPdf | undefined> {
  return withRetry(async (db) => {
    return db.get('pdfs', hash);
  });
}

export async function getAllPdfs(): Promise<StoredPdf[]> {
  return withRetry(async (db) => {
    const all = await db.getAll('pdfs');
    // Sort by updatedAt descending (most recent first)
    return all.sort((a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  });
}

export async function deletePdf(hash: string): Promise<void> {
  return withRetry(async (db) => {
    await db.delete('pdfs', hash);
  });
}

export async function getPdfCount(): Promise<number> {
  return withRetry(async (db) => {
    return db.count('pdfs');
  });
}

// Helper to convert ArrayBuffer to File
export function arrayBufferToFile(buffer: ArrayBuffer, name: string): File {
  return new File([buffer], name, { type: 'application/pdf' });
}
