export interface Flashcard {
  id: string;
  parentId?: string;  // Reference to parent flashcard for child cards
  childType?: ChildCardType;  // Type of child card (increase-detail or atomise)
  pageNumber: number;
  question: string;
  answer: string;
  type: 'basic' | 'bidirectional';
  sourceType?: 'page' | 'selection' | 'question';  // Where the card was generated from
  selectedText?: string;  // The selected text used for generation (first 500 chars)
  createdAt: string;
  updatedAt: string;
}

export type ChildCardType = 'increase-detail' | 'atomise' | 'custom-edit';

export interface FlashcardSet {
  pdfHash: string;
  flashcards: Flashcard[];
  generatedPages: number[];
}

export type ModelChoice = 'sonnet' | 'opus';

export interface GenerateFlashcardsRequest {
  pdfHash: string;
  pageNumber: number;
  pageMarkdown: string;
  contextMarkdown: string;
  model: ModelChoice;
  forceRegenerate?: boolean;
  systemPrompt?: string;
}

export interface GenerateFlashcardsResponse {
  flashcards: Flashcard[];
  cached: boolean;
}

export interface GenerateChildFlashcardRequest {
  pdfHash: string;
  parentFlashcard: Flashcard;
  pageMarkdown: string;
  childType: ChildCardType;
  model: ModelChoice;
  customPrompt?: string;  // Optional custom prompt to override default
}

export interface GenerateChildFlashcardResponse {
  flashcards: Flashcard[];  // Array to support atomise returning multiple cards
}

export interface GenerateFromSelectionRequest {
  pdfHash: string;
  selectedText: string;
  instructions?: string;
  pageNumber: number;
  model: ModelChoice;
  systemPrompt?: string;
}

export interface GenerateFromQuestionRequest {
  pdfHash: string;
  question: string;
  pageNumber: number;
  pageMarkdown: string;
  contextMarkdown: string;
  model: ModelChoice;
}

export interface GenerateFromQuestionResponse {
  flashcard: Flashcard;
}
