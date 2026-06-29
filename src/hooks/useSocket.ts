'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { getSocket, connectSocket, joinDocument, leaveDocument, emitTyping } from '@/services/socket/socket';
import type { DocumentOperation, UserPresence } from '@/types';

export function useSocket(documentId: string | null, userId: string, userName: string) {
  const [connectedUsers, setConnectedUsers] = useState<UserPresence[]>([]);
  const [remoteOperations, setRemoteOperations] = useState<DocumentOperation[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!documentId) return;

    connectSocket();
    const socket = getSocket();

    socket.on('connect', () => {
      joinDocument(documentId);
    });

    socket.on('USER_ONLINE', (data: { socketId: string }) => {
      setConnectedUsers(prev => {
        if (prev.find(u => u.userId === data.socketId)) return prev;
        return [...prev, { userId: data.socketId, name: 'User', isTyping: false, lastSeen: Date.now() }];
      });
    });

    socket.on('USER_OFFLINE', (data: { socketId: string }) => {
      setConnectedUsers(prev => prev.filter(u => u.userId !== data.socketId));
    });

    socket.on('REMOTE_UPDATE', (data: { operations: DocumentOperation[] }) => {
      setRemoteOperations(prev => [...prev, ...data.operations]);
    });

    socket.on('REMOTE_TYPING', (data: { user: { id: string; name: string } }) => {
      setConnectedUsers(prev =>
        prev.map(u =>
          u.userId === data.user.id ? { ...u, isTyping: true, name: data.user.name } : u
        )
      );
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setConnectedUsers(prev =>
          prev.map(u =>
            u.userId === data.user.id ? { ...u, isTyping: false } : u
          )
        );
      }, 3000);
    });

    if (socket.connected) {
      joinDocument(documentId);
    }

    return () => {
      leaveDocument(documentId);
      socket.off('connect');
      socket.off('USER_ONLINE');
      socket.off('USER_OFFLINE');
      socket.off('REMOTE_UPDATE');
      socket.off('REMOTE_TYPING');
    };
  }, [documentId]);

  const sendTypingIndicator = useCallback(() => {
    if (!documentId) return;
    emitTyping(documentId, { id: userId, name: userName });
  }, [documentId, userId, userName]);

  const clearRemoteOperations = useCallback(() => {
    setRemoteOperations([]);
  }, []);

  return { connectedUsers, remoteOperations, clearRemoteOperations, sendTypingIndicator };
}
