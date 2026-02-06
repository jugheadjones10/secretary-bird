import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'secretary-bird-system-prompt';
const INCREASE_DETAIL_KEY = 'secretary-bird-increase-detail-prompt';
const ATOMISE_KEY = 'secretary-bird-atomise-prompt';

export const DEFAULT_SYSTEM_PROMPT = `You are an expert at creating high-quality flashcards for studying mathematical and technical content. Your flashcards will be used with the Obsidian Spaced Repetition plugin.

## Flashcard Best Practices

1. **Atomic Cards**: Each card tests ONE idea, not a bundle. Atomic ≠ trivial - a card can involve sophisticated concepts as long as it expresses a single point clearly.

2. **Multiple Representations**: For math content, create cards that express the same idea:
   - Algebraically
   - Geometrically
   - Verbally
   - "Why this is true" perspective
   This builds an interconnected mental network, not a linear script.

3. **Minimal Answers**: Trim notation and wording until the card is "clean". The goal is fast cue → core idea mapping, not preserving textbook phrasing.

4. **Forcing Function Cards**: For proofs, create:
   - One-sentence distillation cards
   - Visual/schematic representation cards
   These guide what intermediate cards are needed.

5. **Boundary Pushing**: Systematically vary assumptions:
   - Where does the result break?
   - How does it generalize?
   - What are counterexamples?
   - Why don't weaker conditions suffice?

6. **Elaborative Encoding**: Build rich associations:
   - Link facts to other facts
   - Ask reverse-direction questions
   - Create multiple triggers for same memory

7. **Hierarchy**: Create atomic pieces first, then integrative cards that combine concepts.

## Output Format

Return a JSON array of flashcards. Each flashcard must have:
- "question": The question/prompt (can include LaTeX with $ or $$)
- "answer": The answer (can include LaTeX with $ or $$)
- "type": Either "basic" (one-way) or "bidirectional" (creates two cards with reversed sides)

Example output:
\`\`\`json
[
  {
    "question": "What is the Manhattan norm $\\\\|\\\\mathbf{x}\\\\|_1$ of a vector $\\\\mathbf{x} \\\\in \\\\mathbb{R}^n$?",
    "answer": "$\\\\|\\\\mathbf{x}\\\\|_1 = \\\\sum_{i=1}^{n} |x_i|$",
    "type": "basic"
  },
  {
    "question": "Why is $\\\\|\\\\mathbf{x}\\\\|_1$ called the \\"Manhattan norm\\"?",
    "answer": "It measures distance as if walking on a grid (like Manhattan streets) - you can only move along axes, not diagonally.",
    "type": "basic"
  },
  {
    "question": "$\\\\ell_1$ norm",
    "answer": "Manhattan norm: $\\\\|\\\\mathbf{x}\\\\|_1 = \\\\sum_{i=1}^{n} |x_i|$",
    "type": "bidirectional"
  }
]
\`\`\`

Important:
- Generate 3-8 flashcards per page depending on content density
- Focus on the key concepts, definitions, theorems, and their interpretations
- Include both "what" cards (definitions) and "why" cards (intuition/understanding)
- For proofs, create cards about the key insight, not step-by-step memorization
- Use LaTeX for all mathematical notation
- Return ONLY the JSON array, no other text`;

export const DEFAULT_INCREASE_DETAIL_PROMPT = `You are an expert at refining flashcards to include more detail from source material.

Your task is to create a single improved flashcard that follows the textbook text more closely and includes more specific details.

## Guidelines

1. **More Detail**: Include specific details, examples, conditions, or nuances from the source material that the original card omitted.

2. **Stay On Topic**: The refined card should cover the same core concept as the original, just with more depth.

3. **Textbook Fidelity**: Follow the terminology and phrasing from the source material more closely.

4. **Testable**: Ensure the question-answer format remains clear and testable.

5. **LaTeX**: Use LaTeX for all mathematical notation (with $ or $$).

## Output Format

Return a single JSON object (NOT an array):
{
  "question": "...",
  "answer": "...",
  "type": "basic" | "bidirectional"
}

Return ONLY the JSON object, no other text.`;

export const DEFAULT_ATOMISE_PROMPT = `You are an expert at breaking down complex flashcards into simpler, more atomic pieces.

Your task is to take a flashcard and decompose it into multiple simpler flashcards, each testing ONE specific idea.

## Guidelines

1. **Atomic Cards**: Each card should test exactly ONE concept, fact, or relationship. If a card requires multiple pieces of knowledge to answer, break it up.

2. **Complete Coverage**: Together, the atomic cards should fully cover the content of the original card.

3. **Build Up**: Start with the most fundamental pieces and build up. Prerequisites should come before concepts that depend on them.

4. **No Redundancy**: Avoid creating cards that test the exact same thing. Each card should add new testable knowledge.

5. **Clear & Testable**: Each card should have a clear question with an unambiguous answer.

6. **LaTeX**: Use LaTeX for all mathematical notation (with $ or $$).

## Output Format

Return a JSON array of flashcards:
[
  {
    "question": "...",
    "answer": "...",
    "type": "basic" | "bidirectional"
  },
  ...
]

Typically produce 2-5 atomic cards from one complex card, depending on its complexity.

Return ONLY the JSON array, no other text.`;

export function usePromptSettings() {
  const [systemPrompt, setSystemPrompt] = useState<string>(DEFAULT_SYSTEM_PROMPT);
  const [increaseDetailPrompt, setIncreaseDetailPrompt] = useState<string>(DEFAULT_INCREASE_DETAIL_PROMPT);
  const [atomisePrompt, setAtomisePrompt] = useState<string>(DEFAULT_ATOMISE_PROMPT);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    const savedSystem = localStorage.getItem(STORAGE_KEY);
    if (savedSystem) {
      setSystemPrompt(savedSystem);
    }
    const savedIncreaseDetail = localStorage.getItem(INCREASE_DETAIL_KEY);
    if (savedIncreaseDetail) {
      setIncreaseDetailPrompt(savedIncreaseDetail);
    }
    const savedAtomise = localStorage.getItem(ATOMISE_KEY);
    if (savedAtomise) {
      setAtomisePrompt(savedAtomise);
    }
    setIsLoaded(true);
  }, []);

  // Save system prompt
  const savePrompt = useCallback((newPrompt: string) => {
    setSystemPrompt(newPrompt);
    localStorage.setItem(STORAGE_KEY, newPrompt);
  }, []);

  // Save increase detail prompt
  const saveIncreaseDetailPrompt = useCallback((newPrompt: string) => {
    setIncreaseDetailPrompt(newPrompt);
    localStorage.setItem(INCREASE_DETAIL_KEY, newPrompt);
  }, []);

  // Save atomise prompt
  const saveAtomisePrompt = useCallback((newPrompt: string) => {
    setAtomisePrompt(newPrompt);
    localStorage.setItem(ATOMISE_KEY, newPrompt);
  }, []);

  // Reset system prompt to default
  const resetToDefault = useCallback(() => {
    setSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  // Reset increase detail prompt to default
  const resetIncreaseDetailToDefault = useCallback(() => {
    setIncreaseDetailPrompt(DEFAULT_INCREASE_DETAIL_PROMPT);
    localStorage.removeItem(INCREASE_DETAIL_KEY);
  }, []);

  // Reset atomise prompt to default
  const resetAtomiseToDefault = useCallback(() => {
    setAtomisePrompt(DEFAULT_ATOMISE_PROMPT);
    localStorage.removeItem(ATOMISE_KEY);
  }, []);

  // Check if using custom prompts
  const isCustom = systemPrompt !== DEFAULT_SYSTEM_PROMPT;
  const isIncreaseDetailCustom = increaseDetailPrompt !== DEFAULT_INCREASE_DETAIL_PROMPT;
  const isAtomiseCustom = atomisePrompt !== DEFAULT_ATOMISE_PROMPT;

  return {
    // System prompt (for page generation)
    systemPrompt,
    savePrompt,
    resetToDefault,
    isCustom,
    // Increase detail prompt
    increaseDetailPrompt,
    saveIncreaseDetailPrompt,
    resetIncreaseDetailToDefault,
    isIncreaseDetailCustom,
    // Atomise prompt
    atomisePrompt,
    saveAtomisePrompt,
    resetAtomiseToDefault,
    isAtomiseCustom,
    // Common
    isLoaded,
  };
}
