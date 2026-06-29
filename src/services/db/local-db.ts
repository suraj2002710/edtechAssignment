import Dexie, { type Table } from 'dexie';
import type { LocalDocument, DocumentOperation, PendingSyncItem, DocumentVersion } from '@/types';

export class LocalDatabase extends Dexie {
  documents!: Table<LocalDocument, string>;
  operations!: Table<DocumentOperation, string>;
  pendingSync!: Table<PendingSyncItem, number>;
  versions!: Table<DocumentVersion, string>;

  constructor() {
    super('LocalFirstEditor');
    this.version(1).stores({
      documents: 'id, title, updatedAt, syncStatus',
      operations: 'id, documentId, timestamp, [documentId+timestamp]',
      pendingSync: '++id, operationId, documentId, status, [documentId+status]',
      versions: 'id, documentId, createdAt, [documentId+createdAt]',
    });
  }
}

export const localDb = new LocalDatabase();

// Document operations
export async function getLocalDocument(id: string): Promise<LocalDocument | undefined> {
  return localDb.documents.get(id);
}

export async function getAllLocalDocuments(): Promise<LocalDocument[]> {
  return localDb.documents.orderBy('updatedAt').reverse().toArray();
}

export async function saveLocalDocument(doc: LocalDocument): Promise<void> {
  await localDb.documents.put(doc);
}

export async function deleteLocalDocument(id: string): Promise<void> {
  await localDb.transaction('rw', [localDb.documents, localDb.operations, localDb.pendingSync, localDb.versions], async () => {
    await localDb.documents.delete(id);
    await localDb.operations.where('documentId').equals(id).delete();
    await localDb.pendingSync.where('documentId').equals(id).delete();
    await localDb.versions.where('documentId').equals(id).delete();
  });
}

// Operation operations
export async function saveOperation(op: DocumentOperation): Promise<void> {
  await localDb.operations.put(op);
}

export async function getDocumentOperations(documentId: string): Promise<DocumentOperation[]> {
  return localDb.operations.where('documentId').equals(documentId).sortBy('timestamp');
}

// Pending sync operations
export async function addToPendingSync(item: Omit<PendingSyncItem, 'id'>): Promise<void> {
  await localDb.pendingSync.add(item as PendingSyncItem);
}

export async function getPendingOperations(documentId?: string): Promise<PendingSyncItem[]> {
  if (documentId) {
    return localDb.pendingSync.where({ documentId, status: 'pending' }).toArray();
  }
  return localDb.pendingSync.where('status').equals('pending').toArray();
}

export async function markSyncItemStatus(id: number, status: PendingSyncItem['status']): Promise<void> {
  await localDb.pendingSync.update(id, { status });
}

export async function markSyncItemSynced(operationId: string): Promise<void> {
  const items = await localDb.pendingSync.where('operationId').equals(operationId).toArray();
  for (const item of items) {
    if (item.id !== undefined) {
      await localDb.pendingSync.delete(item.id);
    }
  }
}

export async function incrementRetryCount(id: number): Promise<void> {
  const item = await localDb.pendingSync.get(id);
  if (item) {
    await localDb.pendingSync.update(id, { retryCount: item.retryCount + 1 });
  }
}

// Version operations
export async function saveVersion(version: DocumentVersion): Promise<void> {
  await localDb.versions.put(version);
}

export async function getDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
  return localDb.versions.where('documentId').equals(documentId).reverse().sortBy('createdAt');
}

export async function getVersion(id: string): Promise<DocumentVersion | undefined> {
  return localDb.versions.get(id);
}

// Utility
export async function getPendingSyncCount(): Promise<number> {
  return localDb.pendingSync.where('status').equals('pending').count();
}

export async function clearAllLocalData(): Promise<void> {
  await localDb.transaction('rw', [localDb.documents, localDb.operations, localDb.pendingSync, localDb.versions], async () => {
    await localDb.documents.clear();
    await localDb.operations.clear();
    await localDb.pendingSync.clear();
    await localDb.versions.clear();
  });
}
