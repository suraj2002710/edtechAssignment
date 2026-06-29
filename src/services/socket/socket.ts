import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: '/api/socket',
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
    });
  }
  return socket;
}

export function connectSocket(): void {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
}

export function disconnectSocket(): void {
  if (socket?.connected) {
    socket.disconnect();
  }
}

export function joinDocument(documentId: string): void {
  const s = getSocket();
  s.emit('JOIN_DOCUMENT', documentId);
}

export function leaveDocument(documentId: string): void {
  const s = getSocket();
  s.emit('LEAVE_DOCUMENT', documentId);
}

export function emitDocumentUpdate(documentId: string, operations: unknown[]): void {
  const s = getSocket();
  s.emit('DOCUMENT_UPDATE', { documentId, operations });
}

export function emitTyping(documentId: string, user: { id: string; name: string }): void {
  const s = getSocket();
  s.emit('USER_TYPING', { documentId, user });
}
