import { useState } from 'react';
import { Button, Card, Text, Tooltip } from 'reshaped';
import type { Flashcard } from '../types/flashcard';
import { MathJaxPreview } from './MathJaxPreview';

interface FlashcardCardProps {
  flashcard: Flashcard;
  parentFlashcard?: Flashcard;
  onEdit: () => void;
  onDelete: () => void;
  onCopy: () => void;
  onIncreaseDetail?: () => void;
  onAtomise?: () => void;
  onEditWithAI?: () => void;
  onNavigateToParent?: () => void;
  isGeneratingChild?: boolean;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: () => void;
}

export function FlashcardCard({ flashcard, parentFlashcard, onEdit, onDelete, onCopy, onIncreaseDetail, onAtomise, onEditWithAI, onNavigateToParent, isGeneratingChild, isSelectionMode, isSelected, onToggleSelect }: FlashcardCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card padding={4}>
      <div className="space-y-3">
        {/* Header with type badge and actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isSelectionMode && (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={onToggleSelect}
                className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500 cursor-pointer"
              />
            )}
            <span
              className={`text-xs px-2 py-0.5 rounded ${
                flashcard.type === 'bidirectional'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {flashcard.type === 'bidirectional' ? '↔ Bidirectional' : '→ Basic'}
            </span>
            {flashcard.parentId && (
              <>
                {flashcard.childType === 'increase-detail' && (
                  <span className="text-xs px-2 py-0.5 rounded bg-amber-100 text-amber-700 flex items-center gap-1">
                    <DetailIcon className="w-3 h-3" />
                    Detail+
                  </span>
                )}
                {flashcard.childType === 'atomise' && (
                  <span className="text-xs px-2 py-0.5 rounded bg-teal-100 text-teal-700 flex items-center gap-1">
                    <AtomIcon className="w-3 h-3" />
                    Atomic
                  </span>
                )}
                {flashcard.childType === 'custom-edit' && (
                  <span className="text-xs px-2 py-0.5 rounded bg-violet-100 text-violet-700 flex items-center gap-1">
                    <AIEditIcon className="w-3 h-3" />
                    AI Edit
                  </span>
                )}
                {!flashcard.childType && (
                  <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700">
                    Child
                  </span>
                )}
                {parentFlashcard && (
                  <Tooltip
                    text={
                      <div>
                        <div className="font-semibold mb-1">Parent question:</div>
                        <MathJaxPreview content={parentFlashcard.question} />
                      </div>
                    }
                    position="bottom"
                    contentMaxWidth="600px"
                  >
                    {(attributes) => (
                      <button
                        {...attributes}
                        onClick={onNavigateToParent}
                        className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 hover:bg-gray-200 flex items-center gap-1 transition-colors"
                      >
                        <ChevronUpIcon className="w-3 h-3" />
                        Parent
                      </button>
                    )}
                  </Tooltip>
                )}
              </>
            )}
            {flashcard.sourceType === 'selection' && (
              <Tooltip
                text={
                  <div>
                    <div className="font-semibold mb-1">Generated from selection:</div>
                    <div className="text-xs whitespace-pre-wrap max-w-xs">
                      {flashcard.selectedText || '(text not stored)'}
                    </div>
                  </div>
                }
                position="bottom"
                contentMaxWidth="400px"
              >
                {(attributes) => (
                  <span
                    {...attributes}
                    className="text-xs px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 flex items-center gap-1 cursor-help"
                  >
                    <HighlightIcon className="w-3 h-3" />
                    Selection
                  </span>
                )}
              </Tooltip>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="small"
              variant="ghost"
              onClick={handleCopy}
              attributes={{ title: 'Copy to clipboard (Obsidian format)' }}
            >
              {copied ? (
                <CheckIcon className="w-4 h-4 text-green-600" />
              ) : (
                <CopyIcon className="w-4 h-4" />
              )}
            </Button>
            <Button
              size="small"
              variant="ghost"
              onClick={onEdit}
              attributes={{ title: 'Edit flashcard' }}
            >
              <EditIcon className="w-4 h-4" />
            </Button>
            <Button
              size="small"
              variant="ghost"
              color="critical"
              onClick={onDelete}
              attributes={{ title: 'Delete flashcard' }}
            >
              <TrashIcon className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Question */}
        <div>
          <Text variant="caption-1" color="neutral-faded">
            Question
          </Text>
          <div className="mt-1 text-sm">
            <MathJaxPreview content={flashcard.question} />
          </div>
        </div>

        {/* Answer (collapsible) */}
        <div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
          >
            <span>{isExpanded ? '▼' : '▶'}</span>
            <Text variant="caption-1" color="neutral-faded">
              Answer
            </Text>
          </button>
          {isExpanded && (
            <div className="mt-1 text-sm pl-4 border-l-2 border-gray-200">
              <MathJaxPreview content={flashcard.answer} />
            </div>
          )}
        </div>

        {/* Child card generation */}
        {(onIncreaseDetail || onAtomise || onEditWithAI) && !isSelectionMode && (
          <div className="pt-2 border-t border-gray-100 flex items-center gap-2 flex-wrap">
            {onIncreaseDetail && (
              <Button
                size="small"
                variant="outline"
                onClick={onIncreaseDetail}
                disabled={isGeneratingChild}
                loading={isGeneratingChild}
              >
                {isGeneratingChild ? 'Generating...' : 'Increase detail'}
              </Button>
            )}
            {onAtomise && (
              <Button
                size="small"
                variant="outline"
                onClick={onAtomise}
                disabled={isGeneratingChild}
                loading={isGeneratingChild}
              >
                {isGeneratingChild ? 'Generating...' : 'Atomise'}
              </Button>
            )}
            {onEditWithAI && (
              <Button
                size="small"
                variant="outline"
                onClick={onEditWithAI}
                disabled={isGeneratingChild}
              >
                <AIEditIcon className="w-3.5 h-3.5 mr-1" />
                Edit with AI
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

// Icon components
function CopyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
      />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

function EditIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
      />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  );
}

function DetailIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  );
}

function AtomIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function ChevronUpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
    </svg>
  );
}

function HighlightIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
    </svg>
  );
}

function AIEditIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
    </svg>
  );
}
