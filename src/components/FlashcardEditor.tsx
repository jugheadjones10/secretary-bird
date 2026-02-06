import { useState, useEffect } from 'react';
import { Button, Card, Text, FormControl } from 'reshaped';
import type { Flashcard } from '../types/flashcard';
import { MathJaxPreview } from './MathJaxPreview';

interface FlashcardEditorProps {
  flashcard: Flashcard;
  onSave: (updates: Partial<Pick<Flashcard, 'question' | 'answer' | 'type'>>) => void;
  onCancel: () => void;
}

export function FlashcardEditor({ flashcard, onSave, onCancel }: FlashcardEditorProps) {
  const [question, setQuestion] = useState(flashcard.question);
  const [answer, setAnswer] = useState(flashcard.answer);
  const [type, setType] = useState<'basic' | 'bidirectional'>(flashcard.type);
  const [isSaving, setIsSaving] = useState(false);

  // Reset form when flashcard changes
  useEffect(() => {
    setQuestion(flashcard.question);
    setAnswer(flashcard.answer);
    setType(flashcard.type);
  }, [flashcard]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave({ question, answer, type });
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges =
    question !== flashcard.question ||
    answer !== flashcard.answer ||
    type !== flashcard.type;

  return (
    <Card padding={4}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Text variant="body-2" weight="medium">
            Edit Flashcard
          </Text>
          <div className="flex items-center gap-2">
            <Button size="small" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              size="small"
              color="primary"
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
              loading={isSaving}
            >
              Save
            </Button>
          </div>
        </div>

        {/* Type selector */}
        <div>
          <FormControl>
            <FormControl.Label>Card Type</FormControl.Label>
          </FormControl>
          <div className="flex gap-2 mt-1">
            <button
              onClick={() => setType('basic')}
              className={`px-3 py-1.5 text-sm rounded border ${
                type === 'basic'
                  ? 'bg-blue-100 border-blue-300 text-blue-700'
                  : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              → Basic
            </button>
            <button
              onClick={() => setType('bidirectional')}
              className={`px-3 py-1.5 text-sm rounded border ${
                type === 'bidirectional'
                  ? 'bg-purple-100 border-purple-300 text-purple-700'
                  : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              ↔ Bidirectional
            </button>
          </div>
        </div>

        {/* Question editor with live preview */}
        <div>
          <FormControl>
            <FormControl.Label>Question</FormControl.Label>
          </FormControl>
          <div className="grid grid-cols-2 gap-3 mt-1">
            <div>
              <textarea
                value={question}
                onChange={e => setQuestion(e.target.value)}
                className="w-full h-24 p-2 text-sm font-mono border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter question (LaTeX supported: $...$)"
              />
            </div>
            <div className="p-2 bg-gray-50 rounded border overflow-auto h-24">
              <MathJaxPreview content={question} className="text-sm" />
            </div>
          </div>
        </div>

        {/* Answer editor with live preview */}
        <div>
          <FormControl>
            <FormControl.Label>Answer</FormControl.Label>
          </FormControl>
          <div className="grid grid-cols-2 gap-3 mt-1">
            <div>
              <textarea
                value={answer}
                onChange={e => setAnswer(e.target.value)}
                className="w-full h-32 p-2 text-sm font-mono border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter answer (LaTeX supported: $...$)"
              />
            </div>
            <div className="p-2 bg-gray-50 rounded border overflow-auto h-32">
              <MathJaxPreview content={answer} className="text-sm" />
            </div>
          </div>
        </div>

        {/* Help text */}
        <div className="text-xs text-gray-500">
          <p>
            <strong>LaTeX:</strong> Use <code className="bg-gray-100 px-1">$...$</code> for inline math,{' '}
            <code className="bg-gray-100 px-1">$$...$$</code> for display math.
          </p>
        </div>
      </div>
    </Card>
  );
}
