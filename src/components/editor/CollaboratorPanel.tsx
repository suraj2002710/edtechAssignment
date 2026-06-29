'use client';

import { useState, useEffect } from 'react';
import { Users, UserPlus, X, Crown, Pencil, Eye, Trash2 } from 'lucide-react';
import type { Role } from '@/types';

interface Collaborator {
  id: string;
  userId: string;
  role: Role;
  user: { id: string; name: string | null; email: string | null };
}

interface CollaboratorPanelProps {
  documentId: string;
  isOpen: boolean;
  onClose: () => void;
  currentUserRole: Role;
}

export default function CollaboratorPanel({ documentId, isOpen, onClose, currentUserRole }: CollaboratorPanelProps) {
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'EDITOR' | 'VIEWER'>('EDITOR');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) fetchCollaborators();
  }, [isOpen, documentId]);

  const fetchCollaborators = async () => {
    try {
      const res = await fetch(`/api/documents/${documentId}/collaborators`);
      const data = await res.json();
      if (data.success) setCollaborators(data.data);
    } catch { /* offline */ }
  };

  const addCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/collaborators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (data.success) {
        setEmail('');
        fetchCollaborators();
      } else {
        setError(data.error || 'Failed to add');
      }
    } catch {
      setError('Network error');
    }
    setLoading(false);
  };

  const removeCollaborator = async (userId: string) => {
    try {
      await fetch(`/api/documents/${documentId}/collaborators?userId=${userId}`, { method: 'DELETE' });
      fetchCollaborators();
    } catch { /* offline */ }
  };

  const roleIcon = (r: Role) => {
    if (r === 'OWNER') return <Crown size={14} className="text-amber-400" />;
    if (r === 'EDITOR') return <Pencil size={14} className="text-blue-400" />;
    return <Eye size={14} className="text-zinc-400" />;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-zinc-900 border-l border-zinc-700 shadow-2xl z-50 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-zinc-700">
        <h3 className="text-white font-semibold flex items-center gap-2">
          <Users size={18} /> Collaborators
        </h3>
        <button onClick={onClose} className="text-zinc-400 hover:text-white"><X size={18} /></button>
      </div>

      {currentUserRole === 'OWNER' && (
        <form onSubmit={addCollaborator} className="p-4 border-b border-zinc-700 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500"
            required
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'EDITOR' | 'VIEWER')}
              className="flex-1 bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            >
              <option value="EDITOR">Editor</option>
              <option value="VIEWER">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1 disabled:opacity-50"
            >
              <UserPlus size={14} /> Add
            </button>
          </div>
          {error && <p className="text-red-400 text-xs">{error}</p>}
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {collaborators.map(c => (
          <div key={c.id} className="flex items-center justify-between bg-zinc-800 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2">
              {roleIcon(c.role)}
              <div>
                <p className="text-sm text-white">{c.user.name || 'Unknown'}</p>
                <p className="text-xs text-zinc-500">{c.user.email}</p>
              </div>
            </div>
            {currentUserRole === 'OWNER' && c.role !== 'OWNER' && (
              <button
                onClick={() => removeCollaborator(c.userId)}
                className="text-zinc-500 hover:text-red-400 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
