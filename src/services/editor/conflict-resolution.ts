import type {
  DocumentOperation, DocumentContent, CreateBlockPayload,
  DeleteBlockPayload, UpdateBlockPayload, MoveBlockPayload,
  InsertTextPayload, DeleteTextPayload,
} from '@/types';

/**
 * Deterministic Conflict Resolution Algorithm
 * ============================================
 *
 * This module implements operation-based conflict resolution for collaborative editing.
 *
 * RULES:
 * 1. Operations are sorted by (timestamp ASC, clientId ASC) for deterministic ordering.
 * 2. Duplicate operations (same operationId) are ignored.
 * 3. All clients apply operations in the exact same deterministic order.
 * 4. This guarantees eventual consistency: every client reaches the same document state.
 *
 * OPERATION TYPES:
 * - CREATE_BLOCK: Adds a new block at a specified index.
 * - DELETE_BLOCK: Removes a block by its ID.
 * - UPDATE_BLOCK: Updates a block's content, type, or metadata.
 * - MOVE_BLOCK: Moves a block from one index to another.
 * - INSERT_TEXT: Inserts text at a position within a block's content.
 * - DELETE_TEXT: Deletes a range of text from a block's content.
 */

/** Sort operations deterministically by timestamp, then clientId */
export function sortOperations(operations: DocumentOperation[]): DocumentOperation[] {
  return [...operations].sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    return a.clientId.localeCompare(b.clientId);
  });
}

/** Remove duplicate operations by operationId */
export function deduplicateOperations(operations: DocumentOperation[]): DocumentOperation[] {
  const seen = new Set<string>();
  return operations.filter(op => {
    if (seen.has(op.id)) return false;
    seen.add(op.id);
    return true;
  });
}

/** Apply a single operation to a document, returning the new state */
export function applyOperation(doc: DocumentContent, operation: DocumentOperation): DocumentContent {
  const blocks = [...doc.blocks.map(b => ({ ...b }))];

  switch (operation.operationType) {
    case 'CREATE_BLOCK': {
      const payload = operation.payload as CreateBlockPayload;
      const index = Math.min(payload.index, blocks.length);
      blocks.splice(index, 0, { ...payload.block });
      break;
    }
    case 'DELETE_BLOCK': {
      const payload = operation.payload as DeleteBlockPayload;
      const idx = blocks.findIndex(b => b.id === payload.blockId);
      if (idx !== -1) blocks.splice(idx, 1);
      break;
    }
    case 'UPDATE_BLOCK': {
      const payload = operation.payload as UpdateBlockPayload;
      const idx = blocks.findIndex(b => b.id === payload.blockId);
      if (idx !== -1) {
        if (payload.content !== undefined) blocks[idx].content = payload.content;
        if (payload.type !== undefined) blocks[idx].type = payload.type;
        if (payload.meta !== undefined) blocks[idx].meta = { ...blocks[idx].meta, ...payload.meta };
      }
      break;
    }
    case 'MOVE_BLOCK': {
      const payload = operation.payload as MoveBlockPayload;
      const idx = blocks.findIndex(b => b.id === payload.blockId);
      if (idx !== -1) {
        const [block] = blocks.splice(idx, 1);
        const toIndex = Math.min(payload.toIndex, blocks.length);
        blocks.splice(toIndex, 0, block);
      }
      break;
    }
    case 'INSERT_TEXT': {
      const payload = operation.payload as InsertTextPayload;
      const idx = blocks.findIndex(b => b.id === payload.blockId);
      if (idx !== -1) {
        const content = blocks[idx].content;
        const pos = Math.min(payload.position, content.length);
        blocks[idx].content = content.slice(0, pos) + payload.text + content.slice(pos);
      }
      break;
    }
    case 'DELETE_TEXT': {
      const payload = operation.payload as DeleteTextPayload;
      const idx = blocks.findIndex(b => b.id === payload.blockId);
      if (idx !== -1) {
        const content = blocks[idx].content;
        const pos = Math.min(payload.position, content.length);
        const end = Math.min(pos + payload.length, content.length);
        blocks[idx].content = content.slice(0, pos) + content.slice(end);
      }
      break;
    }
  }

  return { blocks };
}

/** Apply a batch of operations in deterministic order */
export function mergeOperationBatch(
  doc: DocumentContent,
  newOperations: DocumentOperation[],
  existingOperations: DocumentOperation[] = []
): { document: DocumentContent; appliedOperations: DocumentOperation[] } {
  const allOperations = [...existingOperations, ...newOperations];
  const unique = deduplicateOperations(allOperations);
  const sorted = sortOperations(unique);

  let result = doc;
  for (const op of sorted) {
    result = applyOperation(result, op);
  }

  return { document: result, appliedOperations: sorted };
}

/** Resolve conflicts between local and remote operation batches */
export function resolveConflicts(
  baseDocument: DocumentContent,
  localOps: DocumentOperation[],
  remoteOps: DocumentOperation[]
): { document: DocumentContent; mergedOperations: DocumentOperation[] } {
  const allOps = [...localOps, ...remoteOps];
  const unique = deduplicateOperations(allOps);
  const sorted = sortOperations(unique);

  let result = baseDocument;
  for (const op of sorted) {
    result = applyOperation(result, op);
  }

  return { document: result, mergedOperations: sorted };
}
