'use client';

import { useState, useEffect, useCallback } from 'react';
import { getSyncEngine, type SyncState } from '@/services/editor/sync-engine';

export function useSync() {
  const [syncState, setSyncState] = useState<SyncState>({
    isSyncing: false,
    lastSyncAt: null,
    pendingCount: 0,
    error: null,
  });

  useEffect(() => {
    const engine = getSyncEngine();
    engine.start();
    const unsubscribe = engine.subscribe(setSyncState);
    return () => {
      unsubscribe();
    };
  }, []);

  const triggerSync = useCallback(() => {
    getSyncEngine().triggerSync();
  }, []);

  return { ...syncState, triggerSync };
}
