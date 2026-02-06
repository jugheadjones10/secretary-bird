import type {
  Flashcard,
  FlashcardSet,
  GenerateFlashcardsRequest,
  GenerateFlashcardsResponse,
  GenerateChildFlashcardRequest,
  GenerateChildFlashcardResponse,
  GenerateFromSelectionRequest,
  GenerateFromQuestionRequest,
  GenerateFromQuestionResponse,
  ModelChoice,
  ChildCardType,
} from '../types/flashcard';

const API_BASE = '/api';

export async function generateFlashcardsAPI(
  pdfHash: string,
  pageNumber: number,
  pageMarkdown: string,
  contextMarkdown: string,
  model: ModelChoice = 'sonnet',
  forceRegenerate: boolean = false,
  systemPrompt?: string
): Promise<GenerateFlashcardsResponse> {
  const response = await fetch(`${API_BASE}/generate-flashcards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pdfHash,
      pageNumber,
      pageMarkdown,
      contextMarkdown,
      model,
      forceRegenerate,
      systemPrompt,
    } as GenerateFlashcardsRequest),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to generate flashcards');
  }

  return response.json();
}

export async function getFlashcardsAPI(pdfHash: string): Promise<FlashcardSet> {
  const response = await fetch(`${API_BASE}/flashcards/${pdfHash}`);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to get flashcards');
  }

  return response.json();
}

export async function updateFlashcardAPI(
  pdfHash: string,
  cardId: string,
  updates: Partial<Pick<Flashcard, 'question' | 'answer' | 'type'>>
): Promise<Flashcard> {
  const response = await fetch(`${API_BASE}/flashcards/${pdfHash}/${cardId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to update flashcard');
  }

  return response.json();
}

export async function deleteFlashcardAPI(
  pdfHash: string,
  cardId: string
): Promise<void> {
  const response = await fetch(`${API_BASE}/flashcards/${pdfHash}/${cardId}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to delete flashcard');
  }
}

export async function generateChildFlashcardAPI(
  pdfHash: string,
  parentFlashcard: Flashcard,
  pageMarkdown: string,
  childType: ChildCardType,
  model: ModelChoice = 'sonnet',
  customPrompt?: string
): Promise<GenerateChildFlashcardResponse> {
  const response = await fetch(`${API_BASE}/generate-child-flashcard`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pdfHash,
      parentFlashcard,
      pageMarkdown,
      childType,
      model,
      customPrompt,
    } as GenerateChildFlashcardRequest),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to generate child flashcard');
  }

  return response.json();
}

export async function generateFromSelectionAPI(
  pdfHash: string,
  selectedText: string,
  instructions: string | undefined,
  pageNumber: number,
  model: ModelChoice = 'sonnet',
  systemPrompt?: string
): Promise<GenerateFlashcardsResponse> {
  const response = await fetch(`${API_BASE}/generate-from-selection`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pdfHash,
      selectedText,
      instructions,
      pageNumber,
      model,
      systemPrompt,
    } as GenerateFromSelectionRequest),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to generate flashcards from selection');
  }

  return response.json();
}

export async function generateFromQuestionAPI(
  pdfHash: string,
  question: string,
  pageNumber: number,
  pageMarkdown: string,
  contextMarkdown: string,
  model: ModelChoice = 'sonnet'
): Promise<GenerateFromQuestionResponse> {
  const response = await fetch(`${API_BASE}/generate-from-question`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pdfHash,
      question,
      pageNumber,
      pageMarkdown,
      contextMarkdown,
      model,
    } as GenerateFromQuestionRequest),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to generate flashcard from question');
  }

  return response.json();
}
