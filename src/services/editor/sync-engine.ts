import { getPendingOperations, markSyncItemSynced, incrementRetryCount, markSyncItemStatus, saveLocalDocument, getLocalDocument } from '@/services/db/local-db';
import { emitDocumentUpdate } from '@/services/socket/socket';
import type { PendingSyncItem } from '@/types';

const MAX_RETRIES = 10;
const MAX_BATCH_SIZE = 50;

export interface SyncState {
  isSyncing: boolean;
  lastSyncAt: number | null;
  pendingCount: number;
  error: string | null;
}

type SyncListener = (state: SyncState) => void;

class SyncEngine {
  private state: SyncState = {
    isSyncing: false,
    lastSyncAt: null,
    pendingCount: 0,
    error: null,
  };
  private listeners: Set<SyncListener> = new Set();
  private syncInterval: ReturnType<typeof setInterval> | null = null;
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.isOnline = true;
        this.triggerSync();
      });
      window.addEventListener('offline', () => {
        this.isOnline = false;
        this.updateState({ error: null });
      });
      window.addEventListener('focus', () => {
        if (this.isOnline) this.triggerSync();
      });
    }
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private updateState(partial: Partial<SyncState>) {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach(l => l(this.state));
  }

  start(intervalMs = 5000) {
    if (this.syncInterval) return;
    this.syncInterval = setInterval(() => this.triggerSync(), intervalMs);
    this.triggerSync();
  }

  stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  async triggerSync() {
    if (this.state.isSyncing || !this.isOnline) return;

    try {
      this.updateState({ isSyncing: true, error: null });

      const pendingItems = await getPendingOperations();
      this.updateState({ pendingCount: pendingItems.length });

      if (pendingItems.length === 0) {
        this.updateState({ isSyncing: false, lastSyncAt: Date.now() });
        return;
      }

      // Group by document
      const byDocument = new Map<string, PendingSyncItem[]>();
      for (const item of pendingItems) {
        if (item.retryCount >= MAX_RETRIES) {
          if (item.id !== undefined) {
            await markSyncItemStatus(item.id, 'failed');
          }
          continue;
        }
        const existing = byDocument.get(item.documentId) || [];
        existing.push(item);
        byDocument.set(item.documentId, existing);
      }

      for (const [documentId, items] of byDocument) {
        await this.syncDocumentOperations(documentId, items.slice(0, MAX_BATCH_SIZE));
      }

      const remaining = await getPendingOperations();
      this.updateState({
        isSyncing: false,
        lastSyncAt: Date.now(),
        pendingCount: remaining.length,
      });
    } catch (error) {
      this.updateState({
        isSyncing: false,
        error: error instanceof Error ? error.message : 'Sync failed',
      });
    }
  }

  private async syncDocumentOperations(documentId: string, items: PendingSyncItem[]) {
    try {
      const operations = items.map(item => item.operation);

      const response = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId, operations }),
      });

      if (response.ok) {
        for (const item of items) {
          await markSyncItemSynced(item.operationId);
        }

        const localDoc = await getLocalDocument(documentId);
        if (localDoc) {
          await saveLocalDocument({ ...localDoc, syncStatus: 'synced', lastSyncedAt: Date.now() });
        }

        emitDocumentUpdate(documentId, operations);
      } else if (response.status === 409) {
        const data = await response.json();
        console.warn('Sync conflict, need to merge:', data);
        for (const item of items) {
          if (item.id !== undefined) {
            await incrementRetryCount(item.id);
          }
        }
      } else if (response.status === 404) {
        // The document might have been created offline. Let's try to create it on the server.
        const localDoc = await getLocalDocument(documentId);
        if (localDoc) {
          try {
            await fetch('/api/documents', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: localDoc.id, title: localDoc.title }),
            });
          } catch {
            // Ignore error, will retry later
          }
        }
        for (const item of items) {
          if (item.id !== undefined) {
            await incrementRetryCount(item.id);
          }
        }
      } else {
        for (const item of items) {
          if (item.id !== undefined) {
            await incrementRetryCount(item.id);
          }
        }
      }
    } catch {
      for (const item of items) {
        if (item.id !== undefined) {
          await incrementRetryCount(item.id);
        }
      }
    }
  }

  getState(): SyncState {
    return { ...this.state };
  }
}

let syncEngineInstance: SyncEngine | null = null;

export function getSyncEngine(): SyncEngine {
  if (!syncEngineInstance) {
    syncEngineInstance = new SyncEngine();
  }
  return syncEngineInstance;
}
