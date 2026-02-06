import { useState } from 'react';
import { Button } from 'reshaped';
import type { Flashcard, ModelChoice } from '../types/flashcard';
import { MathJaxPreview } from './MathJaxPreview';

interface AIEditModalProps {
  flashcard: Flashcard;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (instructions: string, model: ModelChoice) => Promise<void>;
  isLoading: boolean;
}

export function AIEditModal({
  flashcard,
  isOpen,
  onClose,
  onEdit,
  isLoading,
}: AIEditModalProps) {
  const [instructions, setInstructions] = useState('');
  const [selectedModel, setSelectedModel] = useState<ModelChoice>('sonnet');

  const handleEdit = async () => {
    const trimmedInstructions = instructions.trim();
    if (!trimmedInstructions) return;
    await onEdit(trimmedInstructions, selectedModel);
    setInstructions(''); // Clear instructions after generation
  };

  const handleClose = () => {
    setInstructions('');
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Cmd/Ctrl + Enter
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (instructions.trim() && !isLoading) {
        handleEdit();
      }
    }
  };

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
            Edit with AI
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Tell the AI how you want to modify this flashcard
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Current Flashcard Preview */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Current Flashcard
            </label>
            <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 space-y-2">
              <div>
                <span className="text-xs font-medium text-gray-500">Question:</span>
                <div className="text-sm mt-1">
                  <MathJaxPreview content={flashcard.question} />
                </div>
              </div>
              <div className="border-t border-gray-200 pt-2">
                <span className="text-xs font-medium text-gray-500">Answer:</span>
                <div className="text-sm mt-1">
                  <MathJaxPreview content={flashcard.answer} />
                </div>
              </div>
            </div>
          </div>

          {/* Instructions Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Edit Instructions
            </label>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="E.g., 'Make the answer more concise', 'Add an example', 'Focus on the geometric intuition', 'Rephrase the question to be more specific'"
              rows={4}
              disabled={isLoading}
              autoFocus
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <p className="text-xs text-gray-500">
              Describe how you want the AI to modify this flashcard. Press Cmd/Ctrl + Enter to submit.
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
                onClick={() => setSelectedModel('sonnet')}
                disabled={isLoading}
                size="small"
              >
                Sonnet 4.5
              </Button>
              <Button
                variant={selectedModel === 'opus' ? 'solid' : 'outline'}
                color={selectedModel === 'opus' ? 'primary' : 'neutral'}
                onClick={() => setSelectedModel('opus')}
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
            onClick={handleEdit}
            color="primary"
            disabled={isLoading || !instructions.trim()}
            loading={isLoading}
            size="small"
          >
            {isLoading ? 'Editing...' : 'Edit Flashcard'}
          </Button>
        </div>
      </div>
    </div>
  );
}
