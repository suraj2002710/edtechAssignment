'use client';

import { useCallback, useEffect, useRef, memo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { Block, OperationType, OperationPayload, DocumentContent } from '@/types';
import { Plus, Trash2, GripVertical, Type, Heading, List, Quote, Code } from 'lucide-react';

interface EditorProps {
  content: DocumentContent;
  onOperation: (type: OperationType, payload: OperationPayload) => void;
  onTyping?: () => void;
  readOnly?: boolean;
}

const BLOCK_TYPES: { type: Block['type']; icon: React.ReactNode; label: string }[] = [
  { type: 'paragraph', icon: <Type size={14} />, label: 'Text' },
  { type: 'heading', icon: <Heading size={14} />, label: 'Heading' },
  { type: 'list', icon: <List size={14} />, label: 'List' },
  { type: 'quote', icon: <Quote size={14} />, label: 'Quote' },
  { type: 'code', icon: <Code size={14} />, label: 'Code' },
];

const EditorBlock = memo(function EditorBlock({
  block,
  onUpdate,
  onDelete,
  onTypeChange,
  onKeyDown,
  onTyping,
  readOnly,
}: {
  block: Block;
  onUpdate: (blockId: string, content: string) => void;
  onDelete: (blockId: string) => void;
  onTypeChange: (blockId: string, type: Block['type']) => void;
  onKeyDown: (e: React.KeyboardEvent, blockId: string) => void;
  onTyping?: () => void;
  readOnly?: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [block.content]);

  const blockStyles: Record<Block['type'], string> = {
    paragraph: 'text-base text-zinc-200',
    heading: 'text-2xl font-bold text-white',
    list: 'text-base text-zinc-200 pl-6 list-disc',
    quote: 'text-base text-zinc-300 italic border-l-4 border-zinc-600 pl-4',
    code: 'text-sm font-mono text-emerald-300 bg-zinc-900 p-3 rounded',
  };

  return (
    <div className="group flex items-start gap-2 py-1 px-2 rounded-lg hover:bg-zinc-800/50 transition-colors">
      {!readOnly && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pt-1">
          <button className="text-zinc-500 hover:text-zinc-300 cursor-grab" title="Drag">
            <GripVertical size={14} />
          </button>
          <div className="relative group/menu">
            <select
              value={block.type}
              onChange={(e) => onTypeChange(block.id, e.target.value as Block['type'])}
              className="bg-transparent text-zinc-500 hover:text-zinc-300 text-xs cursor-pointer appearance-none pr-4 border-none outline-none"
            >
              {BLOCK_TYPES.map(bt => (
                <option key={bt.type} value={bt.type}>{bt.label}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => onDelete(block.id)}
            className="text-zinc-500 hover:text-red-400 transition-colors"
            title="Delete block"
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={block.content}
        onChange={(e) => {
          onUpdate(block.id, e.target.value);
          onTyping?.();
        }}
        onKeyDown={(e) => onKeyDown(e, block.id)}
        placeholder={block.type === 'heading' ? 'Heading...' : 'Type something...'}
        readOnly={readOnly}
        className={`flex-1 bg-transparent border-none outline-none resize-none overflow-hidden placeholder-zinc-600 ${blockStyles[block.type]}`}
        rows={1}
      />
    </div>
  );
});

export default function Editor({ content, onOperation, onTyping, readOnly }: EditorProps) {
  const handleUpdateBlock = useCallback(
    (blockId: string, newContent: string) => {
      onOperation('UPDATE_BLOCK', { blockId, content: newContent });
    },
    [onOperation]
  );

  const handleDeleteBlock = useCallback(
    (blockId: string) => {
      if (content.blocks.length <= 1) return;
      onOperation('DELETE_BLOCK', { blockId });
    },
    [onOperation, content.blocks.length]
  );

  const handleTypeChange = useCallback(
    (blockId: string, type: Block['type']) => {
      onOperation('UPDATE_BLOCK', { blockId, type });
    },
    [onOperation]
  );

  const handleAddBlock = useCallback(
    (index: number) => {
      const newBlock: Block = { id: uuidv4(), type: 'paragraph', content: '' };
      onOperation('CREATE_BLOCK', { block: newBlock, index });
    },
    [onOperation]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, blockId: string) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const blockIndex = content.blocks.findIndex(b => b.id === blockId);
        handleAddBlock(blockIndex + 1);
      }
      if (e.key === 'Backspace') {
        const block = content.blocks.find(b => b.id === blockId);
        if (block && block.content === '' && content.blocks.length > 1) {
          e.preventDefault();
          handleDeleteBlock(blockId);
        }
      }
    },
    [content.blocks, handleAddBlock, handleDeleteBlock]
  );

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <div className="space-y-1">
        {content.blocks.map((block) => (
          <EditorBlock
            key={block.id}
            block={block}
            onUpdate={handleUpdateBlock}
            onDelete={handleDeleteBlock}
            onTypeChange={handleTypeChange}
            onKeyDown={handleKeyDown}
            onTyping={onTyping}
            readOnly={readOnly}
          />
        ))}
      </div>
      {!readOnly && (
        <button
          onClick={() => handleAddBlock(content.blocks.length)}
          className="mt-4 flex items-center gap-2 text-zinc-500 hover:text-zinc-300 text-sm transition-colors px-2 py-1 rounded hover:bg-zinc-800/50"
        >
          <Plus size={16} /> Add block
        </button>
      )}
    </div>
  );
}
