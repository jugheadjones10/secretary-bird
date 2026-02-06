import type { Flashcard } from '../types/flashcard';

/**
 * Formats a flashcard for Obsidian Spaced Repetition plugin
 *
 * Single-line format: Question::Answer (or :::  for bidirectional)
 * Multi-line format:
 *   Question
 *   ?
 *   Answer (or ?? for bidirectional)
 */
export function formatForObsidian(flashcard: Flashcard): string {
  const questionLines = flashcard.question.trim().split('\n');
  const answerLines = flashcard.answer.trim().split('\n');

  const isBidirectional = flashcard.type === 'bidirectional';

  // Check if both Q and A are single lines
  const isSingleLine = questionLines.length === 1 && answerLines.length === 1;

  if (isSingleLine) {
    // Single-line format
    const separator = isBidirectional ? ':::' : '::';
    return `${flashcard.question.trim()}${separator}${flashcard.answer.trim()}`;
  }

  // Multi-line format
  const separator = isBidirectional ? '??' : '?';
  return `${flashcard.question.trim()}\n${separator}\n${flashcard.answer.trim()}`;
}

/**
 * Formats multiple flashcards for Obsidian SR
 * Each flashcard is separated by a blank line
 */
export function formatAllForObsidian(flashcards: Flashcard[]): string {
  return flashcards.map(formatForObsidian).join('\n\n');
}

/**
 * Formats multiple flashcards with a single blank line between each
 * Used for selected flashcards copy
 */
export function formatSelectedForObsidian(flashcards: Flashcard[]): string {
  return flashcards.map(formatForObsidian).join('\n\n');
}

/**
 * Formats flashcards for a specific page
 */
export function formatPageFlashcardsForObsidian(
  flashcards: Flashcard[],
  pageNumber: number
): string {
  const pageCards = flashcards.filter(f => f.pageNumber === pageNumber);
  return formatAllForObsidian(pageCards);
}
