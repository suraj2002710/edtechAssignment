'use client';

import { useState } from 'react';
import type { DocumentVersion, DocumentContent } from '@/types';
import { History, RotateCcw, Eye, X } from 'lucide-react';

interface VersionHistoryProps {
  versions: DocumentVersion[];
  onRestore: (version: DocumentVersion) => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function VersionHistory({ versions, onRestore, isOpen, onClose }: VersionHistoryProps) {
  const [previewVersion, setPreviewVersion] = useState<DocumentVersion | null>(null);

  if (!isOpen) return null;

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleString();
  };

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-zinc-900 border-l border-zinc-700 shadow-2xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-zinc-700">
        <h3 className="text-white font-semibold flex items-center gap-2">
          <History size={18} /> Version History
        </h3>
        <button onClick={onClose} className="text-zinc-400 hover:text-white">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {versions.length === 0 ? (
          <p className="text-zinc-500 text-sm text-center py-8">No versions saved yet</p>
        ) : (
          versions.map((version, index) => (
            <div
              key={version.id}
              className="bg-zinc-800 rounded-lg p-3 border border-zinc-700 hover:border-zinc-500 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-white text-sm font-medium">Version {versions.length - index}</span>
                <span className="text-zinc-500 text-xs">{formatDate(version.createdAt)}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPreviewVersion(previewVersion?.id === version.id ? null : version)}
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:text-blue-400 transition-colors"
                >
                  <Eye size={12} /> Preview
                </button>
                <button
                  onClick={() => onRestore(version)}
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:text-emerald-400 transition-colors"
                >
                  <RotateCcw size={12} /> Restore
                </button>
              </div>
              {previewVersion?.id === version.id && (
                <div className="mt-3 p-2 bg-zinc-900 rounded text-xs text-zinc-300 max-h-40 overflow-y-auto">
                  {(version.snapshot as DocumentContent).blocks?.map(block => (
                    <p key={block.id} className="mb-1">{block.content || '(empty)'}</p>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
