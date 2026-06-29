'use client';

import { useState, useEffect, use } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, History, Users, Sparkles, Loader2, Save } from 'lucide-react';
import { useDocument } from '@/hooks/useDocument';
import { useSocket } from '@/hooks/useSocket';
import Editor from '@/components/editor/Editor';
import SyncStatus from '@/components/editor/SyncStatus';
import OfflineBanner from '@/components/ui/OfflineBanner';
import VersionHistory from '@/components/editor/VersionHistory';
import CollaboratorPanel from '@/components/editor/CollaboratorPanel';
import AIPanel from '@/components/editor/AIPanel';

export default function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const documentId = resolvedParams.id;
  const { data: session } = useSession();
  const router = useRouter();

  const [title, setTitle] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [showCollaborators, setShowCollaborators] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [selectedText, setSelectedText] = useState('');

  const {
    document,
    versions,
    loading,
    applyLocalOperation,
    applyRemoteOperations,
    updateTitle,
    saveVersionSnapshot,
    restoreVersion,
  } = useDocument(documentId);

  const {
    connectedUsers,
    remoteOperations,
    clearRemoteOperations,
    sendTypingIndicator,
  } = useSocket(
    documentId,
    (session?.user as any)?.id || '',
    session?.user?.name || 'Anonymous'
  );

  useEffect(() => {
    if (document) {
      setTitle(document.title);
    }
  }, [document?.title]);

  useEffect(() => {
    if (remoteOperations.length > 0) {
      applyRemoteOperations(remoteOperations);
      clearRemoteOperations();
    }
  }, [remoteOperations, applyRemoteOperations, clearRemoteOperations]);

  useEffect(() => {
    const handleSelection = () => {
      const text = window.getSelection()?.toString();
      if (text) setSelectedText(text);
    };
    window.addEventListener('mouseup', handleSelection);
    return () => window.removeEventListener('mouseup', handleSelection);
  }, []);

  if (loading || !document) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center">
        <Loader2 size={48} className="animate-spin text-blue-500 mb-4" />
        <p className="text-zinc-400">Loading document...</p>
      </div>
    );
  }

  const role = (document as any).role || 'OWNER';
  const readOnly = role === 'VIEWER';

  return (
    <div className="min-h-screen bg-black flex flex-col">
      <OfflineBanner />
      <header className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-40">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-zinc-400 hover:text-white transition-colors">
              <ChevronLeft size={20} />
            </Link>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                updateTitle(e.target.value);
              }}
              readOnly={readOnly}
              className="bg-transparent text-lg font-medium text-white placeholder-zinc-600 focus:outline-none focus:border-b focus:border-blue-500 max-w-[200px] sm:max-w-xs transition-all"
              placeholder="Document Title"
            />
            <div className="hidden sm:block pl-4 border-l border-zinc-700">
              <SyncStatus />
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden lg:flex -space-x-2 mr-4">
              {connectedUsers.map(u => (
                <div key={u.userId} className="w-8 h-8 rounded-full bg-blue-600 border-2 border-zinc-900 flex items-center justify-center text-xs font-medium text-white uppercase relative group" title={u.name}>
                  {u.name.slice(0, 2)}
                  {u.isTyping && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-zinc-900 animate-pulse" />
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => { setShowAI(!showAI); setShowHistory(false); setShowCollaborators(false); }}
              className={`p-2 rounded-lg transition-colors ${showAI ? 'bg-purple-500/20 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`}
              title="AI Assistant"
            >
              <Sparkles size={18} />
            </button>
            <button
              onClick={() => { setShowHistory(!showHistory); setShowAI(false); setShowCollaborators(false); }}
              className={`p-2 rounded-lg transition-colors ${showHistory ? 'bg-blue-500/20 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`}
              title="Version History"
            >
              <History size={18} />
            </button>
            {!readOnly && (
              <button
                onClick={saveVersionSnapshot}
                className="p-2 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400 rounded-lg transition-colors"
                title="Save Version"
              >
                <Save size={18} />
              </button>
            )}
            <button
              onClick={() => { setShowCollaborators(!showCollaborators); setShowAI(false); setShowHistory(false); }}
              className={`p-2 rounded-lg transition-colors ${showCollaborators ? 'bg-amber-500/20 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'}`}
              title="Collaborators"
            >
              <Users size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 relative overflow-hidden flex">
        <div className="flex-1 overflow-y-auto">
          <Editor
            content={document.content}
            onOperation={applyLocalOperation}
            onTyping={sendTypingIndicator}
            readOnly={readOnly}
          />
        </div>

        <VersionHistory
          isOpen={showHistory}
          onClose={() => setShowHistory(false)}
          versions={versions}
          onRestore={restoreVersion}
        />
        <CollaboratorPanel
          isOpen={showCollaborators}
          onClose={() => setShowCollaborators(false)}
          documentId={documentId}
          currentUserRole={role}
        />
        <AIPanel
          isOpen={showAI}
          onClose={() => setShowAI(false)}
          documentId={documentId}
          documentContent={document.content}
          selectedText={selectedText}
          onApplyText={(text) => {
            if (readOnly) return;
            const blockId = document.content.blocks[document.content.blocks.length - 1].id;
            applyLocalOperation('INSERT_TEXT', { blockId, position: document.content.blocks[document.content.blocks.length - 1].content.length, text: '\n' + text });
          }}
          onApplyTitle={(t) => updateTitle(t)}
        />
      </main>
    </div>
  );
}
