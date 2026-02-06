import { useState } from 'react';
import { Button } from 'reshaped';
import type { ModelChoice } from '../types/flashcard';

interface QuestionCardModalProps {
  pageNumber: number;
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (question: string) => Promise<void>;
  selectedModel: ModelChoice;
  onModelChange: (model: ModelChoice) => void;
  isLoading: boolean;
}

export function QuestionCardModal({
  pageNumber,
  isOpen,
  onClose,
  onGenerate,
  selectedModel,
  onModelChange,
  isLoading,
}: QuestionCardModalProps) {
  const [question, setQuestion] = useState('');

  const handleGenerate = async () => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) return;
    await onGenerate(trimmedQuestion);
    setQuestion(''); // Clear question after generation
  };

  const handleClose = () => {
    setQuestion('');
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Cmd/Ctrl + Enter
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (question.trim() && !isLoading) {
        handleGenerate();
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
            Add Question
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Type your question and the AI will generate an answer based on page {pageNumber}
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Question Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Question
            </label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="E.g., 'What is the definition of a metric space?' or 'How does the chain rule work?'"
              rows={4}
              disabled={isLoading}
              autoFocus
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
            <p className="text-xs text-gray-500">
              The AI will generate an answer based on the current page content. Press Cmd/Ctrl + Enter to submit.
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
            disabled={isLoading || !question.trim()}
            loading={isLoading}
            size="small"
          >
            {isLoading ? 'Generating...' : 'Generate Answer'}
          </Button>
        </div>
      </div>
    </div>
  );
}
