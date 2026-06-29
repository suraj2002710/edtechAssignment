'use client';

import { useState } from 'react';
import { Sparkles, X, FileText, Type, PenLine, ListTodo, Loader2 } from 'lucide-react';
import type { DocumentContent } from '@/types';

interface AIPanelProps {
  documentId: string;
  documentContent: DocumentContent;
  isOpen: boolean;
  onClose: () => void;
  onApplyText: (text: string) => void;
  onApplyTitle: (title: string) => void;
  selectedText?: string;
}

const AI_ACTIONS = [
  { action: 'summarize', label: 'Summarize Document', icon: <FileText size={16} /> },
  { action: 'generate_title', label: 'Generate Title', icon: <Type size={16} /> },
  { action: 'improve_writing', label: 'Improve Writing', icon: <PenLine size={16} /> },
  { action: 'rewrite', label: 'Rewrite Text', icon: <PenLine size={16} /> },
  { action: 'extract_actions', label: 'Extract Action Items', icon: <ListTodo size={16} /> },
  { action: 'meeting_notes', label: 'Meeting Notes', icon: <FileText size={16} /> },
] as const;

export default function AIPanel({ documentId, documentContent, isOpen, onClose, onApplyText, onApplyTitle, selectedText }: AIPanelProps) {
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeAction, setActiveAction] = useState('');

  const runAction = async (action: string) => {
    setLoading(true);
    setError('');
    setResult('');
    setActiveAction(action);

    try {
      const res = await fetch(`/api/documents/${documentId}/ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          selectedText: selectedText || undefined,
          documentContent,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.data.result);
      } else {
        setError(data.error || 'AI request failed');
      }
    } catch {
      setError('Network error - AI requires internet connection');
    }
    setLoading(false);
  };

  const handleApply = () => {
    if (!result) return;
    if (activeAction === 'generate_title') {
      onApplyTitle(result);
    } else {
      onApplyText(result);
    }
    setResult('');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-zinc-900 border-l border-zinc-700 shadow-2xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-zinc-700">
        <h3 className="text-white font-semibold flex items-center gap-2">
          <Sparkles size={18} className="text-purple-400" /> AI Assistant
        </h3>
        <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={18} /></button>
      </div>

      <div className="p-4 space-y-2 border-b border-zinc-700">
        {AI_ACTIONS.map(({ action, label, icon }) => (
          <button
            key={action}
            onClick={() => runAction(action)}
            disabled={loading}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-sm transition-colors disabled:opacity-50"
          >
            {icon} {label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 size={24} className="animate-spin text-purple-400" />
          </div>
        )}
        {error && <p className="text-red-400 text-sm">{error}</p>}
        {result && (
          <div className="space-y-3">
            <div className="bg-zinc-800 rounded-lg p-3 text-sm text-zinc-200 whitespace-pre-wrap">{result}</div>
            <button
              onClick={handleApply}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Apply to Document
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
