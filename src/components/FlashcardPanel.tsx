import { useState, useEffect } from 'react';
import { Button, Text } from 'reshaped';
import type { Flashcard, ModelChoice, ChildCardType } from '../types/flashcard';
import { FlashcardCard } from './FlashcardCard';
import { FlashcardEditor } from './FlashcardEditor';
import { QuestionCardModal } from './QuestionCardModal';
import { AIEditModal } from './AIEditModal';
import { formatSelectedForObsidian } from '../utils/flashcardFormat';

const AUTO_GENERATE_KEY = 'secretary-bird-auto-generate';

interface FlashcardPanelProps {
  flashcards: Flashcard[];
  currentPage: number;
  isLoading: boolean;
  generatingChildForCardId: string | null;
  error: string | null;
  selectedModel: ModelChoice;
  onModelChange: (model: ModelChoice) => void;
  onGenerate: (pageNumber: number, forceRegenerate?: boolean) => void;
  onGenerateChild: (parentCard: Flashcard, childType: ChildCardType, customInstructions?: string, model?: ModelChoice) => Promise<void>;
  onGenerateFromQuestion: (question: string, pageNumber: number) => Promise<void>;
  onUpdate: (cardId: string, updates: Partial<Pick<Flashcard, 'question' | 'answer' | 'type'>>) => Promise<void>;
  onDelete: (cardId: string) => Promise<void>;
  onCopy: (flashcard: Flashcard) => Promise<void>;
  onCopyPage: (pageNumber: number) => Promise<void>;
  isPageGenerated: (pageNumber: number) => boolean;
}

export function FlashcardPanel({
  flashcards,
  currentPage,
  isLoading,
  generatingChildForCardId,
  error,
  selectedModel,
  onModelChange,
  onGenerate,
  onGenerateChild,
  onGenerateFromQuestion,
  onUpdate,
  onDelete,
  onCopy,
  onCopyPage,
  isPageGenerated,
}: FlashcardPanelProps) {
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [copiedPage, setCopiedPage] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());
  const [copiedSelected, setCopiedSelected] = useState(false);
  const [isQuestionModalOpen, setIsQuestionModalOpen] = useState(false);
  const [aiEditCardId, setAiEditCardId] = useState<string | null>(null);
  const [autoGenerate, setAutoGenerate] = useState(() => {
    const stored = localStorage.getItem(AUTO_GENERATE_KEY);
    return stored !== null ? stored === 'true' : true; // Default to true
  });

  // Persist auto-generate setting
  useEffect(() => {
    localStorage.setItem(AUTO_GENERATE_KEY, String(autoGenerate));
  }, [autoGenerate]);

  // Filter flashcards to current page
  const pageFlashcards = flashcards.filter(f => f.pageNumber === currentPage);

  // Auto-generate when page changes (if not already generated and auto-generate is enabled)
  useEffect(() => {
    if (autoGenerate && currentPage > 0 && !isPageGenerated(currentPage) && !isLoading) {
      onGenerate(currentPage);
    }
  }, [autoGenerate, currentPage, isPageGenerated, isLoading, onGenerate]);

  const handleCopyPage = async () => {
    await onCopyPage(currentPage);
    setCopiedPage(true);
    setTimeout(() => setCopiedPage(false), 2000);
  };

  const toggleSelectionMode = () => {
    setIsSelectionMode(prev => !prev);
    setSelectedCardIds(new Set());
  };

  const toggleCardSelection = (cardId: string) => {
    setSelectedCardIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(cardId)) {
        newSet.delete(cardId);
      } else {
        newSet.add(cardId);
      }
      return newSet;
    });
  };

  const handleCopySelected = async () => {
    const selectedCards = pageFlashcards.filter(f => selectedCardIds.has(f.id));
    const formatted = formatSelectedForObsidian(selectedCards);
    await navigator.clipboard.writeText(formatted);
    setCopiedSelected(true);
    setTimeout(() => {
      setCopiedSelected(false);
      setIsSelectionMode(false);
      setSelectedCardIds(new Set());
    }, 1500);
  };

  const handleSelectAll = () => {
    const allCardIds = new Set(pageFlashcards.map(f => f.id));
    setSelectedCardIds(allCardIds);
  };

  const handleDeleteSelected = async () => {
    if (selectedCardIds.size === 0) return;
    const confirmed = window.confirm(`Delete ${selectedCardIds.size} selected card${selectedCardIds.size > 1 ? 's' : ''}?`);
    if (!confirmed) return;

    // Delete all selected cards
    for (const cardId of selectedCardIds) {
      await onDelete(cardId);
    }

    // Clear selection and exit selection mode
    setSelectedCardIds(new Set());
    setIsSelectionMode(false);
  };

  const handleGenerateFromQuestion = async (question: string) => {
    await onGenerateFromQuestion(question, currentPage);
    setIsQuestionModalOpen(false);
  };

  const handleAIEdit = async (instructions: string, model: ModelChoice) => {
    const card = flashcards.find(f => f.id === aiEditCardId);
    if (!card) return;
    await onGenerateChild(card, 'custom-edit', instructions, model);
    setAiEditCardId(null);
  };

  const aiEditCard = aiEditCardId ? flashcards.find(f => f.id === aiEditCardId) : null;

  const editingCard = editingCardId
    ? flashcards.find(f => f.id === editingCardId)
    : null;

  // Helper to find parent flashcard
  const findParentFlashcard = (flashcard: Flashcard): Flashcard | undefined => {
    if (!flashcard.parentId) return undefined;
    return flashcards.find(f => f.id === flashcard.parentId);
  };

  // Helper to scroll to a flashcard
  const scrollToFlashcard = (flashcardId: string) => {
    const element = document.getElementById(`flashcard-${flashcardId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Add temporary highlight effects (flash animation + border)
      element.classList.add('highlight-flash', 'highlight-border');
      setTimeout(() => {
        element.classList.remove('highlight-flash', 'highlight-border');
      }, 3000);
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header */}
      <div className="p-3 bg-white border-b space-y-3">
        <div className="flex items-center justify-between">
          <Text variant="body-2" weight="medium">
            Flashcards
          </Text>
          <Text variant="caption-1" color="neutral-faded">
            Page {currentPage}
          </Text>
        </div>

        {/* Model selector and actions */}
        <div className="flex items-center gap-2">
          <select
            value={selectedModel}
            onChange={e => onModelChange(e.target.value as ModelChoice)}
            className="text-sm border rounded px-2 py-1 bg-white"
            disabled={isLoading}
          >
            <option value="sonnet">Claude Sonnet 4.5</option>
            <option value="opus">Claude Opus 4.5</option>
          </select>

          <Button
            size="small"
            onClick={() => onGenerate(currentPage, true)}
            disabled={isLoading}
            loading={isLoading}
          >
            {isPageGenerated(currentPage) ? 'Regenerate' : 'Generate'}
          </Button>

          <Button
            size="small"
            variant="outline"
            onClick={() => setIsQuestionModalOpen(true)}
            disabled={isLoading}
          >
            + Question
          </Button>
          {pageFlashcards.length > 0 && !isSelectionMode && (
            <>
              <Button size="small" variant="outline" onClick={handleCopyPage}>
                {copiedPage ? '✓ Copied!' : 'Copy All'}
              </Button>
              <Button size="small" variant="outline" onClick={toggleSelectionMode}>
                Select
              </Button>
            </>
          )}
          {isSelectionMode && (
            <>
              <Button
                size="small"
                variant="outline"
                onClick={handleSelectAll}
              >
                Select All
              </Button>
              <Button
                size="small"
                variant="outline"
                onClick={handleCopySelected}
                disabled={selectedCardIds.size === 0}
              >
                {copiedSelected ? '✓ Copied!' : `Copy (${selectedCardIds.size})`}
              </Button>
              <Button
                size="small"
                variant="outline"
                color="critical"
                onClick={handleDeleteSelected}
                disabled={selectedCardIds.size === 0}
              >
                Delete ({selectedCardIds.size})
              </Button>
              <Button size="small" variant="ghost" onClick={toggleSelectionMode}>
                Cancel
              </Button>
            </>
          )}
        </div>

        {/* Auto-generate toggle */}
        <label className="flex items-center gap-2 cursor-pointer">
          <div className="relative">
            <input
              type="checkbox"
              checked={autoGenerate}
              onChange={e => setAutoGenerate(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-gray-300 rounded-full peer peer-checked:bg-blue-500 transition-colors" />
            <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-white rounded-full shadow peer-checked:translate-x-4 transition-transform" />
          </div>
          <Text variant="caption-1" color="neutral-faded">
            Auto-generate for new pages
          </Text>
        </label>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-3">
        {/* Error display */}
        {error && (
          <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="flex flex-col items-center gap-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
              <Text variant="caption-1" color="neutral-faded">
                Generating flashcards...
              </Text>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && pageFlashcards.length === 0 && !error && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Text variant="body-2" color="neutral-faded">
              No flashcards for this page yet.
            </Text>
            <Text variant="caption-1" color="neutral-faded" className="mt-1">
              Click "Generate" to create flashcards.
            </Text>
          </div>
        )}

        {/* Flashcard list */}
        {!isLoading && pageFlashcards.length > 0 && (
          <div className="space-y-3">
            {pageFlashcards.map(flashcard => {
              const parentFlashcard = findParentFlashcard(flashcard);
              return (
                <div key={flashcard.id} id={`flashcard-${flashcard.id}`}>
                  {editingCardId === flashcard.id && editingCard ? (
                    <FlashcardEditor
                      flashcard={editingCard}
                      onSave={async updates => {
                        await onUpdate(flashcard.id, updates);
                        setEditingCardId(null);
                      }}
                      onCancel={() => setEditingCardId(null)}
                    />
                  ) : (
                    <FlashcardCard
                      flashcard={flashcard}
                      parentFlashcard={parentFlashcard}
                      onEdit={() => setEditingCardId(flashcard.id)}
                      onDelete={() => onDelete(flashcard.id)}
                      onCopy={() => onCopy(flashcard)}
                      onIncreaseDetail={() => onGenerateChild(flashcard, 'increase-detail')}
                      onAtomise={() => onGenerateChild(flashcard, 'atomise')}
                      onEditWithAI={() => setAiEditCardId(flashcard.id)}
                      onNavigateToParent={
                        parentFlashcard ? () => scrollToFlashcard(flashcard.parentId!) : undefined
                      }
                      isGeneratingChild={generatingChildForCardId === flashcard.id}
                      isSelectionMode={isSelectionMode}
                      isSelected={selectedCardIds.has(flashcard.id)}
                      onToggleSelect={() => toggleCardSelection(flashcard.id)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer with stats */}
      {pageFlashcards.length > 0 && (
        <div className="p-2 bg-white border-t text-center">
          <Text variant="caption-1" color="neutral-faded">
            {pageFlashcards.length} card{pageFlashcards.length !== 1 ? 's' : ''} on this page
          </Text>
        </div>
      )}

      {/* Question Modal */}
      <QuestionCardModal
        pageNumber={currentPage}
        isOpen={isQuestionModalOpen}
        onClose={() => setIsQuestionModalOpen(false)}
        onGenerate={handleGenerateFromQuestion}
        selectedModel={selectedModel}
        onModelChange={onModelChange}
        isLoading={isLoading}
      />

      {/* AI Edit Modal */}
      {aiEditCard && (
        <AIEditModal
          flashcard={aiEditCard}
          isOpen={aiEditCardId !== null}
          onClose={() => setAiEditCardId(null)}
          onEdit={handleAIEdit}
          isLoading={generatingChildForCardId === aiEditCardId}
        />
      )}
    </div>
  );
}
