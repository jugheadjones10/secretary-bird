import { useState } from 'react';
import { Button, Text } from 'reshaped';
import type { ModelChoice } from '../types/flashcard';

interface SelectionCardModalProps {
  selectedText: string;
  pageNumber: number;
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (text: string, instructions?: string) => Promise<void>;
  selectedModel: ModelChoice;
  onModelChange: (model: ModelChoice) => void;
  isLoading: boolean;
}

export function SelectionCardModal({
  selectedText,
  pageNumber,
  isOpen,
  onClose,
  onGenerate,
  selectedModel,
  onModelChange,
  isLoading,
}: SelectionCardModalProps) {
  const [instructions, setInstructions] = useState('');
  const [showFullText, setShowFullText] = useState(false);

  const handleGenerate = async () => {
    const trimmedInstructions = instructions.trim();
    await onGenerate(selectedText, trimmedInstructions || undefined);
    setInstructions(''); // Clear instructions after generation
  };

  const handleClose = () => {
    setInstructions('');
    setShowFullText(false);
    onClose();
  };

  const displayText = showFullText ? selectedText : selectedText.substring(0, 500);
  const needsTruncation = selectedText.length > 500;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black bg-opacity-50"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            Generate Cards from Selection
          </h2>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Selected Text */}
          <div className="space-y-2">
            <Text variant="body-2" weight="bold">
              Selected Text (Page {pageNumber})
            </Text>
            <div className="bg-gray-50 border rounded-lg p-3 max-h-48 overflow-y-auto font-mono text-sm whitespace-pre-wrap">
              {displayText}
              {needsTruncation && !showFullText && '...'}
            </div>
            {needsTruncation && (
              <button
                onClick={() => setShowFullText(!showFullText)}
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                {showFullText ? 'Show less' : 'Show more'}
              </button>
            )}
          </div>

          {/* Instructions */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Instructions (optional)
            </label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="E.g., 'Focus on definitions', 'Create cards about key formulas', etc."
              rows={3}
              disabled={isLoading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <p className="text-xs text-gray-500">
              Add any specific instructions for how to generate the flashcards
            </p>
          </div>

          {/* Model Selection */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Model
            </label>
            <div className="flex gap-2">
              <Button
                variant={selectedModel === 'sonnet' ? 'solid' : 'outline'}
                color={selectedModel === 'sonnet' ? 'primary' : 'neutral'}
                onClick={() => onModelChange('sonnet')}
                disabled={isLoading}
                size="small"
              >
                Sonnet 4.5
              </Button>
              <Button
                variant={selectedModel === 'opus' ? 'solid' : 'outline'}
                color={selectedModel === 'opus' ? 'primary' : 'neutral'}
                onClick={() => onModelChange('opus')}
                disabled={isLoading}
                size="small"
              >
                Opus 4.5
              </Button>
            </div>
            <p className="text-xs text-gray-500">
              Sonnet is faster and more cost-effective; Opus provides higher quality
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex justify-end gap-2">
          <Button onClick={handleClose} variant="ghost" disabled={isLoading} size="small">
            Cancel
          </Button>
          <Button
            onClick={handleGenerate}
            color="primary"
            disabled={isLoading || !selectedText.trim()}
            loading={isLoading}
            size="small"
          >
            {isLoading ? 'Generating...' : 'Generate Cards'}
          </Button>
        </div>
      </div>
    </div>
  );
}
