import { z } from 'zod';

// Max limits for security
const MAX_PAYLOAD_SIZE = 1024 * 100; // 100KB
const MAX_OPERATIONS_PER_BATCH = 100;
const MAX_DOCUMENT_TITLE_LENGTH = 500;
const MAX_BLOCK_CONTENT_LENGTH = 50000;
const MAX_BLOCKS_PER_DOCUMENT = 1000;

export const blockSchema = z.object({
  id: z.string(),
  type: z.enum(['paragraph', 'heading', 'list', 'quote', 'code']),
  content: z.string().max(MAX_BLOCK_CONTENT_LENGTH),
  meta: z.record(z.string(), z.unknown()).optional(),
});

export const documentContentSchema = z.object({
  blocks: z.array(blockSchema).max(MAX_BLOCKS_PER_DOCUMENT),
});

export const operationPayloadSchema = z.union([
  z.object({ blockId: z.string(), position: z.number().int().min(0), text: z.string().max(MAX_BLOCK_CONTENT_LENGTH) }),
  z.object({ blockId: z.string(), position: z.number().int().min(0), length: z.number().int().min(1) }),
  z.object({ blockId: z.string(), content: z.string().max(MAX_BLOCK_CONTENT_LENGTH).optional(), type: z.enum(['paragraph', 'heading', 'list', 'quote', 'code']).optional(), meta: z.record(z.string(), z.unknown()).optional() }),
  z.object({ blockId: z.string(), fromIndex: z.number().int().min(0), toIndex: z.number().int().min(0) }),
  z.object({ block: blockSchema, index: z.number().int().min(0) }),
  z.object({ blockId: z.string() }),
]);

export const operationSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  clientId: z.string(),
  version: z.number().int().min(0),
  operationType: z.enum(['INSERT_TEXT', 'DELETE_TEXT', 'UPDATE_BLOCK', 'MOVE_BLOCK', 'CREATE_BLOCK', 'DELETE_BLOCK']),
  payload: operationPayloadSchema,
  timestamp: z.number(),
});

export const operationBatchSchema = z.object({
  documentId: z.string(),
  operations: z.array(operationSchema).max(MAX_OPERATIONS_PER_BATCH),
});

export const createDocumentSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1).max(MAX_DOCUMENT_TITLE_LENGTH).optional().default('Untitled Document'),
});

export const updateDocumentSchema = z.object({
  title: z.string().min(1).max(MAX_DOCUMENT_TITLE_LENGTH).optional(),
});

export const addCollaboratorSchema = z.object({
  email: z.string().email(),
  role: z.enum(['EDITOR', 'VIEWER']),
});

export const signUpSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
});

export const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const saveVersionSchema = z.object({
  snapshot: documentContentSchema,
});

export const aiActionSchema = z.object({
  action: z.enum(['summarize', 'generate_title', 'improve_writing', 'rewrite', 'extract_actions', 'meeting_notes']),
  selectedText: z.string().max(MAX_BLOCK_CONTENT_LENGTH).optional(),
  documentContent: documentContentSchema,
});

export {
  MAX_PAYLOAD_SIZE,
  MAX_OPERATIONS_PER_BATCH,
  MAX_DOCUMENT_TITLE_LENGTH,
  MAX_BLOCK_CONTENT_LENGTH,
  MAX_BLOCKS_PER_DOCUMENT,
};
