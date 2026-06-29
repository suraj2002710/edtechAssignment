'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { Plus, FileText, LogOut, Clock, Users, WifiOff } from 'lucide-react';
import { getAllLocalDocuments } from '@/services/db/local-db';
import type { LocalDocument } from '@/types';
import { useOnline } from '@/hooks/useOnline';
import OfflineBanner from '@/components/ui/OfflineBanner';

export default function DashboardPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const isOnline = useOnline();
  const [documents, setDocuments] = useState<LocalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadDocuments();
  }, [isOnline]);

  const loadDocuments = async () => {
    setLoading(true);
    let localDocs = await getAllLocalDocuments();

    if (isOnline) {
      try {
        const res = await fetch('/api/documents');
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            // Basic merge for dashboard view
            const serverDocs = data.data;
            const serverIds = new Set(serverDocs.map((d: any) => d.id));
            const merged = [...localDocs.filter(d => !serverIds.has(d.id)), ...serverDocs];
            setDocuments(merged.sort((a, b) => b.updatedAt - a.updatedAt));
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback to local
      }
    }
    setDocuments(localDocs);
    setLoading(false);
  };

  const createDocument = async () => {
    setCreating(true);
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Untitled Document' }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        router.push(`/document/${data.data.id}`);
      }
    } catch {
      // Handle offline creation
      const { v4: uuidv4 } = await import('uuid');
      const { saveLocalDocument } = await import('@/services/db/local-db');
      const id = uuidv4();
      await saveLocalDocument({
        id,
        title: 'Untitled Document',
        content: { blocks: [{ id: uuidv4(), type: 'paragraph', content: '' }] },
        currentVersion: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        syncStatus: 'pending',
        role: 'OWNER',
      });
      router.push(`/document/${id}`);
    }
    setCreating(false);
  };

  if (!session) return null; // Handled by middleware or layout

  return (
    <div className="min-h-screen bg-black">
      <OfflineBanner />
      <header className="bg-zinc-900 border-b border-zinc-800 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-500 p-2 rounded-lg">
              <FileText size={20} className="text-white" />
            </div>
            <h1 className="text-xl font-bold text-white">Editor</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-400">{session.user?.name}</span>
            <button
              onClick={() => signOut()}
              className="text-zinc-500 hover:text-white transition-colors flex items-center gap-1"
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-semibold text-white">Recent Documents</h2>
          <button
            onClick={createDocument}
            disabled={creating}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Plus size={18} /> {creating ? 'Creating...' : 'New Document'}
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-48 bg-zinc-900 rounded-xl animate-pulse border border-zinc-800" />
            ))}
          </div>
        ) : documents.length === 0 ? (
          <div className="text-center py-20 bg-zinc-900 rounded-2xl border border-zinc-800">
            <FileText size={48} className="mx-auto text-zinc-700 mb-4" />
            <h3 className="text-xl font-medium text-white mb-2">No documents yet</h3>
            <p className="text-zinc-400 mb-6">Create a new document to get started</p>
            <button
              onClick={createDocument}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg inline-flex items-center gap-2 transition-colors"
            >
              <Plus size={18} /> Create Document
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {documents.map(doc => (
              <Link
                key={doc.id}
                href={`/document/${doc.id}`}
                className="group bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:border-zinc-600 transition-all flex flex-col h-48"
              >
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-white group-hover:text-blue-400 transition-colors line-clamp-2">
                    {doc.title || 'Untitled Document'}
                  </h3>
                  {doc.syncStatus === 'pending' && !isOnline && (
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold tracking-wider text-amber-500 mt-2 bg-amber-500/10 px-2 py-1 rounded">
                      <WifiOff size={10} /> Local Changes
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                  <div className="flex items-center gap-1">
                    <Clock size={14} />
                    {new Date(doc.updatedAt).toLocaleDateString()}
                  </div>
                  {(doc as any).collaborators && (doc as any).collaborators.length > 0 && (
                    <div className="flex items-center gap-1">
                      <Users size={14} />
                      {(doc as any).collaborators.length}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
