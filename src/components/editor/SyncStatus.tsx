'use client';

import { useSync } from '@/hooks/useSync';
import { useOnline } from '@/hooks/useOnline';
import { Cloud, CloudOff, Loader2, AlertCircle, Check } from 'lucide-react';

export default function SyncStatus() {
  const { isSyncing, lastSyncAt, pendingCount, error, triggerSync } = useSync();
  const isOnline = useOnline();

  const formatTime = (ts: number | null) => {
    if (!ts) return 'Never';
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return new Date(ts).toLocaleTimeString();
  };

  return (
    <div className="flex items-center gap-3 text-sm">
      {!isOnline ? (
        <span className="flex items-center gap-1 text-amber-400">
          <CloudOff size={14} /> Offline
        </span>
      ) : error ? (
        <button onClick={triggerSync} className="flex items-center gap-1 text-red-400 hover:text-red-300">
          <AlertCircle size={14} /> Sync Error
        </button>
      ) : isSyncing ? (
        <span className="flex items-center gap-1 text-blue-400">
          <Loader2 size={14} className="animate-spin" /> Syncing...
        </span>
      ) : (
        <span className="flex items-center gap-1 text-emerald-400">
          <Check size={14} /> Synced
        </span>
      )}
      {pendingCount > 0 && (
        <span className="text-zinc-400">{pendingCount} pending</span>
      )}
      <span className="text-zinc-500">Last: {formatTime(lastSyncAt)}</span>
    </div>
  );
}
