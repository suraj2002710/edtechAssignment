import { v4 as uuidv4 } from 'uuid';
import type { DocumentOperation, OperationType, OperationPayload, Block } from '@/types';

let clientId: string | null = null;

export function getClientId(): string {
  if (!clientId) {
    if (typeof window !== 'undefined') {
      clientId = localStorage.getItem('clientId');
      if (!clientId) {
        clientId = uuidv4();
        localStorage.setItem('clientId', clientId);
      }
    } else {
      clientId = uuidv4();
    }
  }
  return clientId;
}

export function createOperation(
  documentId: string,
  operationType: OperationType,
  payload: OperationPayload,
  version: number
): DocumentOperation {
  return {
    id: uuidv4(),
    documentId,
    clientId: getClientId(),
    version,
    operationType,
    payload,
    timestamp: Date.now(),
  };
}

export function createBlock(
  documentId: string, block: Block, index: number, version: number
): DocumentOperation {
  return createOperation(documentId, 'CREATE_BLOCK', { block, index }, version);
}

export function deleteBlock(
  documentId: string, blockId: string, version: number
): DocumentOperation {
  return createOperation(documentId, 'DELETE_BLOCK', { blockId }, version);
}

export function updateBlock(
  documentId: string, blockId: string,
  changes: { content?: string; type?: Block['type']; meta?: Record<string, unknown> },
  version: number
): DocumentOperation {
  return createOperation(documentId, 'UPDATE_BLOCK', { blockId, ...changes }, version);
}

export function moveBlock(
  documentId: string, blockId: string, fromIndex: number, toIndex: number, version: number
): DocumentOperation {
  return createOperation(documentId, 'MOVE_BLOCK', { blockId, fromIndex, toIndex }, version);
}

export function insertText(
  documentId: string, blockId: string, position: number, text: string, version: number
): DocumentOperation {
  return createOperation(documentId, 'INSERT_TEXT', { blockId, position, text }, version);
}

export function deleteText(
  documentId: string, blockId: string, position: number, length: number, version: number
): DocumentOperation {
  return createOperation(documentId, 'DELETE_TEXT', { blockId, position, length }, version);
}
