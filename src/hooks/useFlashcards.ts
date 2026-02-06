import { useState, useCallback, useEffect, useRef } from 'react';
import type { Flashcard, ModelChoice, ChildCardType } from '../types/flashcard';
import {
  generateFlashcardsAPI,
  generateChildFlashcardAPI,
  generateFromSelectionAPI,
  generateFromQuestionAPI,
  getFlashcardsAPI,
  updateFlashcardAPI,
  deleteFlashcardAPI,
} from '../api/flashcards';
import { formatForObsidian, formatAllForObsidian } from '../utils/flashcardFormat';

interface UseFlashcardsOptions {
  pdfHash: string | null;
  contextMarkdown: string;
  pages: Array<{ pageNumber: number; markdown: string }>;
  systemPrompt?: string;
  increaseDetailPrompt?: string;
  atomisePrompt?: string;
}

export function useFlashcards({ pdfHash, contextMarkdown, pages, systemPrompt, increaseDetailPrompt, atomisePrompt }: UseFlashcardsOptions) {
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [generatedPages, setGeneratedPages] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [generatingChildForCardId, setGeneratingChildForCardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<ModelChoice>(() => {
    // Restore model selection from sessionStorage
    const saved = sessionStorage.getItem('selected-model');
    return (saved === 'opus' || saved === 'sonnet') ? saved : 'sonnet';
  });

  // Track which pages are currently being generated to prevent duplicate requests
  const generatingPagesRef = useRef<Set<number>>(new Set());

  // Persist model selection
  useEffect(() => {
    sessionStorage.setItem('selected-model', selectedModel);
  }, [selectedModel]);

  // Load cached flashcards when pdfHash changes
  useEffect(() => {
    if (!pdfHash) {
      setFlashcards([]);
      setGeneratedPages(new Set());
      return;
    }

    const loadCachedFlashcards = async () => {
      try {
        const flashcardSet = await getFlashcardsAPI(pdfHash);
        setFlashcards(flashcardSet.flashcards);
        setGeneratedPages(new Set(flashcardSet.generatedPages));
      } catch (err) {
        console.error('Failed to load cached flashcards:', err);
        // Not a fatal error, just no cache available
      }
    };

    loadCachedFlashcards();
  }, [pdfHash]);

  // Generate flashcards for a specific page
  const generateForPage = useCallback(
    async (pageNumber: number, forceRegenerate: boolean = false) => {
      if (!pdfHash) return;

      // Check if already generating this page
      if (generatingPagesRef.current.has(pageNumber)) {
        return;
      }

      // Check if already generated (unless force regenerate)
      if (!forceRegenerate && generatedPages.has(pageNumber)) {
        return;
      }

      const page = pages.find(p => p.pageNumber === pageNumber);
      if (!page) return;

      generatingPagesRef.current.add(pageNumber);
      setIsLoading(true);
      setError(null);

      try {
        const response = await generateFlashcardsAPI(
          pdfHash,
          pageNumber,
          page.markdown,
          contextMarkdown,
          selectedModel,
          forceRegenerate,
          systemPrompt
        );

        // Update flashcards state
        setFlashcards(prev => {
          // Remove old flashcards for this page if regenerating
          const filtered = forceRegenerate
            ? prev.filter(f => f.pageNumber !== pageNumber)
            : prev;
          // Add new flashcards
          return [...filtered, ...response.flashcards];
        });

        // Mark page as generated
        setGeneratedPages(prev => new Set([...prev, pageNumber]));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate flashcards');
        console.error('Flashcard generation error:', err);
      } finally {
        generatingPagesRef.current.delete(pageNumber);
        setIsLoading(false);
      }
    },
    [pdfHash, pages, contextMarkdown, selectedModel, generatedPages, systemPrompt]
  );

  // Update a flashcard
  const updateFlashcard = useCallback(
    async (cardId: string, updates: Partial<Pick<Flashcard, 'question' | 'answer' | 'type'>>) => {
      if (!pdfHash) return;

      try {
        const updated = await updateFlashcardAPI(pdfHash, cardId, updates);
        setFlashcards(prev =>
          prev.map(f => (f.id === cardId ? updated : f))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update flashcard');
        throw err;
      }
    },
    [pdfHash]
  );

  // Delete a flashcard
  const deleteFlashcard = useCallback(
    async (cardId: string) => {
      if (!pdfHash) return;

      try {
        await deleteFlashcardAPI(pdfHash, cardId);
        setFlashcards(prev => prev.filter(f => f.id !== cardId));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete flashcard');
        throw err;
      }
    },
    [pdfHash]
  );

  // Generate child flashcard(s) from a parent
  const generateChildCard = useCallback(
    async (parentCard: Flashcard, childType: ChildCardType, customInstructions?: string, overrideModel?: ModelChoice) => {
      if (!pdfHash) return;

      // Get the page markdown for the parent card's page
      const page = pages.find(p => p.pageNumber === parentCard.pageNumber);
      if (!page) {
        setError('Could not find page content for this flashcard');
        return;
      }

      // Determine which custom prompt to use
      let customPrompt: string | undefined;
      if (childType === 'custom-edit') {
        customPrompt = customInstructions;
      } else if (childType === 'increase-detail') {
        customPrompt = increaseDetailPrompt;
      } else if (childType === 'atomise') {
        customPrompt = atomisePrompt;
      }

      // Use override model if provided (for custom-edit), otherwise use selected model
      const modelToUse = overrideModel || selectedModel;

      setGeneratingChildForCardId(parentCard.id);
      setError(null);

      try {
        const response = await generateChildFlashcardAPI(
          pdfHash,
          parentCard,
          page.markdown,
          childType,
          modelToUse,
          customPrompt
        );

        // Add the new child flashcard(s) to state (insert after parent)
        setFlashcards(prev => {
          const parentIndex = prev.findIndex(f => f.id === parentCard.id);
          if (parentIndex === -1) {
            return [...prev, ...response.flashcards];
          }
          // Insert after parent
          const newFlashcards = [...prev];
          newFlashcards.splice(parentIndex + 1, 0, ...response.flashcards);
          return newFlashcards;
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate child flashcard');
        console.error('Child flashcard generation error:', err);
      } finally {
        setGeneratingChildForCardId(null);
      }
    },
    [pdfHash, pages, selectedModel, increaseDetailPrompt, atomisePrompt]
  );

  // Copy single flashcard to clipboard
  const copyFlashcard = useCallback(async (flashcard: Flashcard) => {
    const formatted = formatForObsidian(flashcard);
    await navigator.clipboard.writeText(formatted);
  }, []);

  // Copy all flashcards for a page
  const copyPageFlashcards = useCallback(
    async (pageNumber: number) => {
      const pageCards = flashcards.filter(f => f.pageNumber === pageNumber);
      const formatted = formatAllForObsidian(pageCards);
      await navigator.clipboard.writeText(formatted);
    },
    [flashcards]
  );

  // Copy all flashcards
  const copyAllFlashcards = useCallback(async () => {
    const formatted = formatAllForObsidian(flashcards);
    await navigator.clipboard.writeText(formatted);
  }, [flashcards]);

  // Get flashcards for a specific page
  const getFlashcardsForPage = useCallback(
    (pageNumber: number) => {
      return flashcards.filter(f => f.pageNumber === pageNumber);
    },
    [flashcards]
  );

  // Check if a page has been generated
  const isPageGenerated = useCallback(
    (pageNumber: number) => generatedPages.has(pageNumber),
    [generatedPages]
  );

  // Generate flashcards from selected text
  const generateFromSelection = useCallback(
    async (selectedText: string, instructions: string | undefined, pageNumber: number) => {
      if (!pdfHash) return;

      setIsLoading(true);
      setError(null);

      try {
        const response = await generateFromSelectionAPI(
          pdfHash,
          selectedText,
          instructions,
          pageNumber,
          selectedModel,
          systemPrompt
        );

        // Add new flashcards to state
        setFlashcards(prev => [...prev, ...response.flashcards]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate flashcards from selection');
        console.error('Selection flashcard generation error:', err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [pdfHash, selectedModel, systemPrompt]
  );

  // Generate flashcard from user-provided question (LLM generates answer)
  const generateFromQuestion = useCallback(
    async (question: string, pageNumber: number) => {
      if (!pdfHash) return;

      const page = pages.find(p => p.pageNumber === pageNumber);
      if (!page) {
        setError('Could not find page content');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await generateFromQuestionAPI(
          pdfHash,
          question,
          pageNumber,
          page.markdown,
          contextMarkdown,
          selectedModel
        );

        // Add the new flashcard to state
        setFlashcards(prev => [...prev, response.flashcard]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to generate flashcard from question');
        console.error('Question flashcard generation error:', err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [pdfHash, pages, contextMarkdown, selectedModel]
  );

  return {
    flashcards,
    generatedPages,
    isLoading,
    generatingChildForCardId,
    error,
    selectedModel,
    setSelectedModel,
    generateForPage,
    generateChildCard,
    generateFromSelection,
    generateFromQuestion,
    updateFlashcard,
    deleteFlashcard,
    copyFlashcard,
    copyPageFlashcards,
    copyAllFlashcards,
    getFlashcardsForPage,
    isPageGenerated,
  };
}
