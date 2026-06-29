'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { getLocalDocument, saveLocalDocument, saveOperation, addToPendingSync, getDocumentVersions as getLocalVersions, saveVersion as saveLocalVersion } from '@/services/db/local-db';
import { applyOperation } from '@/services/editor/conflict-resolution';
import { createOperation } from '@/services/editor/operations';
import { getSyncEngine } from '@/services/editor/sync-engine';
import type { LocalDocument, DocumentContent, DocumentOperation, OperationType, OperationPayload, Block, DocumentVersion } from '@/types';

const DEFAULT_CONTENT: DocumentContent = {
  blocks: [
    { id: uuidv4(), type: 'paragraph', content: '' },
  ],
};

export function useDocument(documentId: string) {
  const [document, setDocument] = useState<LocalDocument | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      let doc = await getLocalDocument(documentId);
      if (!doc) {
        try {
          const res = await fetch(`/api/documents/${documentId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.data) {
              const serverDoc = data.data;
              let content = DEFAULT_CONTENT;
              if (serverDoc.operations && serverDoc.operations.length > 0) {
                for (const op of serverDoc.operations) {
                  const parsedOp: DocumentOperation = {
                    ...op,
                    payload: typeof op.payload === 'string' ? JSON.parse(op.payload) : op.payload,
                    timestamp: new Date(op.timestamp).getTime(),
                  };
                  content = applyOperation(content, parsedOp);
                }
              }
              doc = {
                id: serverDoc.id,
                title: serverDoc.title,
                content,
                currentVersion: serverDoc.currentVersion,
                createdAt: new Date(serverDoc.createdAt).getTime(),
                updatedAt: new Date(serverDoc.updatedAt).getTime(),
                syncStatus: 'synced',
                lastSyncedAt: Date.now(),
                role: serverDoc.role,
              };
              await saveLocalDocument(doc);
            }
          }
        } catch {
          // Offline
        }
        if (!doc) {
          doc = {
            id: documentId,
            title: 'Untitled Document',
            content: DEFAULT_CONTENT,
            currentVersion: 0,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            syncStatus: 'pending',
            role: 'OWNER',
          };
          await saveLocalDocument(doc);
        }
      }
      setDocument(doc);

      const localVersions = await getLocalVersions(documentId);
      setVersions(localVersions);

      setLoading(false);
    }
    load();
  }, [documentId]);

  const applyLocalOperation = useCallback(
    async (operationType: OperationType, payload: OperationPayload) => {
      if (!document) return;

      const op = createOperation(documentId, operationType, payload, document.currentVersion + 1);

      const newContent = applyOperation(document.content, op);
      const updatedDoc: LocalDocument = {
        ...document,
        content: newContent,
        currentVersion: op.version,
        updatedAt: Date.now(),
        syncStatus: 'pending',
      };

      setDocument(updatedDoc);

      await saveLocalDocument(updatedDoc);
      await saveOperation(op);
      await addToPendingSync({
        operationId: op.id,
        documentId,
        operation: op,
        status: 'pending',
        retryCount: 0,
        createdAt: Date.now(),
      });

      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        getSyncEngine().triggerSync();
      }, 1000);
    },
    [document, documentId]
  );

  const applyRemoteOperations = useCallback(
    async (operations: DocumentOperation[]) => {
      if (!document) return;
      let content = document.content;
      for (const op of operations) {
        content = applyOperation(content, op);
      }
      const updatedDoc: LocalDocument = {
        ...document,
        content,
        updatedAt: Date.now(),
      };
      setDocument(updatedDoc);
      await saveLocalDocument(updatedDoc);
    },
    [document]
  );

  const updateTitle = useCallback(
    async (title: string) => {
      if (!document) return;
      const updatedDoc = { ...document, title, updatedAt: Date.now() };
      setDocument(updatedDoc);
      await saveLocalDocument(updatedDoc);
      try {
        await fetch(`/api/documents/${documentId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title }),
        });
      } catch {
        // Offline
      }
    },
    [document, documentId]
  );

  const saveVersionSnapshot = useCallback(async () => {
    if (!document) return;
    const version: DocumentVersion = {
      id: uuidv4(),
      documentId,
      snapshot: document.content,
      createdBy: 'local',
      createdAt: Date.now(),
    };
    await saveLocalVersion(version);
    setVersions(prev => [version, ...prev]);

    try {
      await fetch(`/api/documents/${documentId}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: document.content }),
      });
    } catch {
      // Offline
    }
  }, [document, documentId]);

  const restoreVersion = useCallback(
    async (version: DocumentVersion) => {
      if (!document) return;
      const newVersion: DocumentVersion = {
        id: uuidv4(),
        documentId,
        snapshot: version.snapshot,
        createdBy: 'local',
        createdAt: Date.now(),
      };
      await saveLocalVersion(newVersion);

      const updatedDoc: LocalDocument = {
        ...document,
        content: version.snapshot,
        updatedAt: Date.now(),
        syncStatus: 'pending',
      };
      setDocument(updatedDoc);
      await saveLocalDocument(updatedDoc);
      setVersions(prev => [newVersion, ...prev]);
    },
    [document, documentId]
  );

  return {
    document,
    versions,
    loading,
    applyLocalOperation,
    applyRemoteOperations,
    updateTitle,
    saveVersionSnapshot,
    restoreVersion,
  };
}
