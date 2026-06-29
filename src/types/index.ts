
export interface Block {
  id: string;
  type: 'paragraph' | 'heading' | 'list' | 'quote' | 'code';
  content: string;
  meta?: Record<string, unknown>;
}

export interface DocumentContent {
  blocks: Block[];
}

export type OperationType =
  | 'INSERT_TEXT'
  | 'DELETE_TEXT'
  | 'UPDATE_BLOCK'
  | 'MOVE_BLOCK'
  | 'CREATE_BLOCK'
  | 'DELETE_BLOCK';

export interface DocumentOperation {
  id: string;
  documentId: string;
  clientId: string;
  version: number;
  operationType: OperationType;
  payload: OperationPayload;
  timestamp: number;
}

export interface InsertTextPayload {
  blockId: string;
  position: number;
  text: string;
}

export interface DeleteTextPayload {
  blockId: string;
  position: number;
  length: number;
}

export interface UpdateBlockPayload {
  blockId: string;
  content?: string;
  type?: Block['type'];
  meta?: Record<string, unknown>;
}

export interface MoveBlockPayload {
  blockId: string;
  fromIndex: number;
  toIndex: number;
}

export interface CreateBlockPayload {
  block: Block;
  index: number;
}

export interface DeleteBlockPayload {
  blockId: string;
}

export type OperationPayload =
  | InsertTextPayload
  | DeleteTextPayload
  | UpdateBlockPayload
  | MoveBlockPayload
  | CreateBlockPayload
  | DeleteBlockPayload;

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'error' | 'offline';

export type Role = 'OWNER' | 'EDITOR' | 'VIEWER';

export interface LocalDocument {
  id: string;
  title: string;
  content: DocumentContent;
  currentVersion: number;
  createdAt: number;
  updatedAt: number;
  syncStatus: SyncStatus;
  lastSyncedAt?: number;
  role?: Role;
}

export interface PendingSyncItem {
  id?: number;
  operationId: string;
  documentId: string;
  operation: DocumentOperation;
  status: 'pending' | 'syncing' | 'failed';
  retryCount: number;
  createdAt: number;
}
export interface DocumentVersion {
  id: string;
  documentId: string;
  snapshot: DocumentContent;
  createdBy: string;
  createdAt: number;
}

export type SocketEvent =
  | 'JOIN_DOCUMENT'
  | 'LEAVE_DOCUMENT'
  | 'DOCUMENT_UPDATE'
  | 'REMOTE_UPDATE'
  | 'USER_TYPING'
  | 'REMOTE_TYPING'
  | 'USER_ONLINE'
  | 'USER_OFFLINE';


export interface UserPresence {
  userId: string;
  name: string;
  isTyping: boolean;
  lastSeen: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
