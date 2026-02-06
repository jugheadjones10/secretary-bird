import Anthropic from '@anthropic-ai/sdk';
import { nanoid } from 'nanoid';

let client: Anthropic | null = null;

/**
 * Extracts JSON from a text response that may include markdown code fences or other text.
 * Handles various formats:
 * - Complete markdown code fences: ```json {...} ```
 * - Truncated responses with opening fence only: ```json {...
 * - Bare JSON without fences: {...} or [...]
 */
function extractJSON(text: string): string {
  // Try complete code fence first (with closing ```)
  const completeFence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (completeFence) {
    return completeFence[1].trim();
  }

  // Try opening fence without closing (handles truncated responses)
  const openFence = text.match(/```(?:json)?\s*([\s\S]*)/);
  if (openFence) {
    const content = openFence[1].trim();
    // Find where JSON starts
    const jsonStart = content.search(/[\[{]/);
    if (jsonStart !== -1) {
      return content.substring(jsonStart);
    }
  }

  // No code fences - find JSON object/array directly
  const jsonStart = text.search(/[\[{]/);
  if (jsonStart !== -1) {
    return text.substring(jsonStart).trim();
  }

  // Return original text as fallback
  return text.trim();
}

function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not set in environment variables');
    }
    // Debug: log key info (first/last few chars only for security)
    console.log(`Anthropic API key loaded: ${apiKey.substring(0, 12)}...${apiKey.substring(apiKey.length - 4)} (length: ${apiKey.length})`);
    client = new Anthropic({
      apiKey: apiKey,
    });
  }
  return client;
}

export interface Flashcard {
  id: string;
  parentId?: string;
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

type ModelChoice = 'sonnet' | 'opus';

const MODEL_MAP: Record<ModelChoice, string> = {
  sonnet: 'claude-sonnet-4-5',
  opus: 'claude-opus-4-5',
};

const SYSTEM_PROMPT = `You are an expert at creating high-quality flashcards for studying mathematical and technical content. Your flashcards will be used with the Obsidian Spaced Repetition plugin.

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
    "question": "What is the Manhattan norm $\\|\\mathbf{x}\\|_1$ of a vector $\\mathbf{x} \\in \\mathbb{R}^n$?",
    "answer": "$\\|\\mathbf{x}\\|_1 = \\sum_{i=1}^{n} |x_i|$",
    "type": "basic"
  },
  {
    "question": "Why is $\\|\\mathbf{x}\\|_1$ called the \"Manhattan norm\"?",
    "answer": "It measures distance as if walking on a grid (like Manhattan streets) - you can only move along axes, not diagonally.",
    "type": "basic"
  },
  {
    "question": "$\\ell_1$ norm",
    "answer": "Manhattan norm: $\\|\\mathbf{x}\\|_1 = \\sum_{i=1}^{n} |x_i|$",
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

function truncateContext(fullContext: string, currentPageContent: string, maxTokens: number = 80000): string {
  // Rough estimate: 4 characters per token
  const estimatedTokens = fullContext.length / 4;

  if (estimatedTokens <= maxTokens) {
    return fullContext;
  }

  // Find the position of current page content in the full context
  const currentPageIndex = fullContext.indexOf(currentPageContent);

  if (currentPageIndex === -1) {
    // Current page not found, just truncate from the start
    const maxChars = maxTokens * 4;
    return fullContext.substring(0, maxChars) + '\n\n[Content truncated due to length...]';
  }

  // Keep current page plus surrounding context
  const maxChars = maxTokens * 4;
  const currentPageChars = currentPageContent.length;
  const remainingChars = maxChars - currentPageChars;

  // Split remaining space between before and after
  const charsBefore = Math.floor(remainingChars * 0.4);
  const charsAfter = Math.floor(remainingChars * 0.4);

  const startIndex = Math.max(0, currentPageIndex - charsBefore);
  const endIndex = Math.min(fullContext.length, currentPageIndex + currentPageChars + charsAfter);

  let truncated = '';

  if (startIndex > 0) {
    truncated += '[Earlier content omitted...]\n\n';
  }

  truncated += fullContext.substring(startIndex, endIndex);

  if (endIndex < fullContext.length) {
    truncated += '\n\n[Later content omitted...]';
  }

  return truncated;
}

export async function generateFlashcardsForPage(
  pageNumber: number,
  pageMarkdown: string,
  contextMarkdown: string,
  model: ModelChoice = 'sonnet',
  customSystemPrompt?: string
): Promise<Flashcard[]> {
  const anthropic = getClient();

  // Truncate context if needed
  const truncatedContext = truncateContext(contextMarkdown, pageMarkdown);

  // Use custom system prompt if provided, otherwise use default
  const systemPromptToUse = customSystemPrompt || SYSTEM_PROMPT;

  const userPrompt = `Generate flashcards for the following page content. This is page ${pageNumber}.

## Full Document Context (for understanding relationships between concepts):
${truncatedContext}

## Current Page Content (focus your flashcards on this):
${pageMarkdown}

Generate high-quality flashcards following the best practices. Return only a JSON array.`;

  const response = await anthropic.messages.create({
    model: MODEL_MAP[model],
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    system: systemPromptToUse,
  });

  // Extract text from response
  const textContent = response.content.find(block => block.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  // Parse JSON from response
  let flashcardsData: Array<{ question: string; answer: string; type: 'basic' | 'bidirectional' }>;

  try {
    const jsonStr = extractJSON(textContent.text);
    flashcardsData = JSON.parse(jsonStr);
  } catch {
    throw new Error(`Failed to parse flashcards JSON: ${textContent.text.substring(0, 200)}`);
  }

  // Convert to full Flashcard objects
  const now = new Date().toISOString();
  const flashcards: Flashcard[] = flashcardsData.map(card => ({
    id: nanoid(),
    pageNumber,
    question: card.question,
    answer: card.answer,
    type: card.type || 'basic',
    createdAt: now,
    updatedAt: now,
  }));

  return flashcards;
}

const INCREASE_DETAIL_SYSTEM_PROMPT = `You are an expert at refining flashcards to include more detail from source material.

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

const ATOMISE_SYSTEM_PROMPT = `You are an expert at breaking down complex flashcards into simpler, more atomic pieces.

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

const CUSTOM_EDIT_SYSTEM_PROMPT = `You are an expert at editing and improving flashcards for studying mathematical and technical content.

The user will provide a flashcard and instructions for how they want it modified. Your task is to create a single improved flashcard following their instructions.

## Guidelines

1. **Follow Instructions**: Carefully follow the user's specific instructions for how to modify the flashcard.

2. **Edit Both Sides**: You can and should edit BOTH the question AND the answer as needed to follow the user's instructions. Don't assume only the answer should change.

3. **Maintain Quality**: Ensure the modified card remains clear, testable, and educationally valuable.

4. **LaTeX**: Use LaTeX (with $ or $$) for all mathematical notation.

5. **Stay Focused**: Keep the card focused on the same general topic unless the instructions say otherwise.

## Output Format

Return a single JSON object (NOT an array):
{
  "question": "...",
  "answer": "...",
  "type": "basic" | "bidirectional"
}

Return ONLY the JSON object, no other text.`;

export async function generateChildFlashcards(
  parentFlashcard: Flashcard,
  pageMarkdown: string,
  childType: ChildCardType,
  model: ModelChoice = 'sonnet',
  customPrompt?: string
): Promise<Flashcard[]> {
  const anthropic = getClient();

  let systemPrompt: string;
  let userPrompt: string;
  let expectsArray: boolean;

  if (childType === 'increase-detail') {
    systemPrompt = customPrompt || INCREASE_DETAIL_SYSTEM_PROMPT;
    userPrompt = `Refine the following flashcard to include more detail from the source material.

## Original Flashcard
Question: ${parentFlashcard.question}
Answer: ${parentFlashcard.answer}

## Source Material (from textbook):
${pageMarkdown}

Create a single improved flashcard that covers the same concept but includes more specific details, examples, or nuances from the source material. Return only the JSON object.`;
    expectsArray = false;
  } else if (childType === 'atomise') {
    systemPrompt = customPrompt || ATOMISE_SYSTEM_PROMPT;
    userPrompt = `Break down the following flashcard into simpler, more atomic flashcards.

## Original Flashcard
Question: ${parentFlashcard.question}
Answer: ${parentFlashcard.answer}

## Source Material (from textbook):
${pageMarkdown}

Decompose this into multiple simpler flashcards, each testing ONE specific idea. Return only the JSON array.`;
    expectsArray = true;
  } else if (childType === 'custom-edit') {
    systemPrompt = CUSTOM_EDIT_SYSTEM_PROMPT;
    userPrompt = `Edit the following flashcard according to the user's instructions.

## Original Flashcard
Question: ${parentFlashcard.question}
Answer: ${parentFlashcard.answer}

## Source Material (from textbook):
${pageMarkdown}

## User's Edit Instructions:
${customPrompt}

Create an improved flashcard following the user's instructions. Return only the JSON object.`;
    expectsArray = false;
  } else {
    throw new Error(`Unknown child card type: ${childType}`);
  }

  const response = await anthropic.messages.create({
    model: MODEL_MAP[model],
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    system: systemPrompt,
  });

  // Extract text from response
  const textContent = response.content.find(block => block.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  // Parse JSON from response
  let flashcardsData: Array<{ question: string; answer: string; type: 'basic' | 'bidirectional' }>;

  try {
    const jsonStr = extractJSON(textContent.text);
    const parsed = JSON.parse(jsonStr);

    // Normalize to array
    flashcardsData = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    throw new Error(`Failed to parse flashcard JSON: ${textContent.text.substring(0, 200)}`);
  }

  // Create the child flashcards
  const now = new Date().toISOString();
  const childFlashcards: Flashcard[] = flashcardsData.map(card => ({
    id: nanoid(),
    parentId: parentFlashcard.id,
    childType: childType,
    pageNumber: parentFlashcard.pageNumber,
    question: card.question,
    answer: card.answer,
    type: card.type || 'basic',
    createdAt: now,
    updatedAt: now,
  }));

  return childFlashcards;
}

const SELECTION_SYSTEM_PROMPT = `You are an expert at creating high-quality flashcards for studying mathematical and technical content. Your flashcards will be used with the Obsidian Spaced Repetition plugin.

The user has selected a specific portion of text from their study material and wants flashcards focused on that content.

## Flashcard Best Practices

1. **Atomic Cards**: Each card tests ONE idea, not a bundle. Atomic ≠ trivial - a card can involve sophisticated concepts as long as it expresses a single point clearly.

2. **Multiple Representations**: For math content, create cards that express the same idea:
   - Algebraically
   - Geometrically
   - Verbally
   - "Why this is true" perspective

3. **Minimal Answers**: Trim notation and wording until the card is "clean". The goal is fast cue → core idea mapping.

4. **Elaborative Encoding**: Build rich associations and multiple triggers for the same memory.

## Output Format

Return a JSON array of flashcards. Each flashcard must have:
- "question": The question/prompt (can include LaTeX with $ or $$)
- "answer": The answer (can include LaTeX with $ or $$)
- "type": Either "basic" (one-way) or "bidirectional" (creates two cards with reversed sides)

Important:
- Generate 2-5 flashcards focused specifically on the selected text
- If user provided instructions, follow them carefully
- Maintain high quality - don't create cards just to fill a quota
- Use LaTeX for all mathematical notation
- Return ONLY the JSON array, no other text`;

export async function generateFlashcardsFromSelection(
  pageNumber: number,
  selectedText: string,
  instructions: string | undefined,
  model: ModelChoice = 'sonnet',
  customSystemPrompt?: string
): Promise<Flashcard[]> {
  const anthropic = getClient();

  const systemPromptToUse = customSystemPrompt || SELECTION_SYSTEM_PROMPT;

  let userPrompt = `Generate flashcards for the following selected text from page ${pageNumber}.

## Selected Text:
${selectedText}`;

  if (instructions) {
    userPrompt += `

## User Instructions:
${instructions}

Please follow these instructions when generating the flashcards.`;
  }

  userPrompt += `

Generate high-quality flashcards following the best practices. Return only a JSON array.`;

  const response = await anthropic.messages.create({
    model: MODEL_MAP[model],
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    system: systemPromptToUse,
  });

  // Extract text from response
  const textContent = response.content.find(block => block.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  // Parse JSON from response
  let flashcardsData: Array<{ question: string; answer: string; type: 'basic' | 'bidirectional' }>;

  try {
    const jsonStr = extractJSON(textContent.text);
    flashcardsData = JSON.parse(jsonStr);
  } catch {
    throw new Error(`Failed to parse flashcards JSON: ${textContent.text.substring(0, 200)}`);
  }

  // Convert to full Flashcard objects with sourceType metadata
  const now = new Date().toISOString();
  const flashcards: Flashcard[] = flashcardsData.map(card => ({
    id: nanoid(),
    pageNumber,
    question: card.question,
    answer: card.answer,
    type: card.type || 'basic',
    sourceType: 'selection',
    selectedText: selectedText.substring(0, 500), // Store first 500 chars for reference
    createdAt: now,
    updatedAt: now,
  }));

  return flashcards;
}

// Keep old function name for backward compatibility (alias)
export const generateChildFlashcard = generateChildFlashcards;

const ANSWER_GENERATION_SYSTEM_PROMPT = `You are an expert at creating high-quality flashcards about mathematical and technical content.

The user has written a question idea and wants you to create a complete flashcard based on the source material provided.

## Guidelines

1. **Refine the Question**: You may improve, clarify, or rephrase the user's question to make it clearer, more precise, or better suited for flashcard study. Use proper LaTeX notation where appropriate.

2. **Accurate**: Base your answer strictly on the source material provided. Don't make up information.

3. **Concise**: Keep both question and answer brief and to the point.

4. **LaTeX**: Use LaTeX (with $ or $$) for all mathematical notation in both question and answer.

5. **Testable**: The question should be clear and the answer should be unambiguous.

## Output Format

Return a JSON object with:
- "question": The question (can be the user's original or an improved version)
- "answer": The generated answer (can include LaTeX with $ or $$)
- "type": Either "basic" (one-way) or "bidirectional" (suggest bidirectional if the Q/A pair works well reversed)

Return ONLY the JSON object, no other text.`;

export async function generateAnswerForQuestion(
  question: string,
  pageMarkdown: string,
  contextMarkdown: string,
  model: ModelChoice = 'sonnet'
): Promise<{ question: string; answer: string; type: 'basic' | 'bidirectional' }> {
  const anthropic = getClient();

  // Truncate context if needed
  const truncatedContext = truncateContext(contextMarkdown, pageMarkdown);

  const userPrompt = `Create a flashcard based on the user's question idea and the source material.

## User's Question Idea:
${question}

## Source Material (current page):
${pageMarkdown}

## Full Document Context (for understanding relationships):
${truncatedContext}

Create a high-quality flashcard. You may refine or improve the question for clarity and precision. Return only the JSON object.`;

  const response = await anthropic.messages.create({
    model: MODEL_MAP[model],
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    system: ANSWER_GENERATION_SYSTEM_PROMPT,
  });

  // Extract text from response
  const textContent = response.content.find(block => block.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  // Parse JSON from response
  try {
    const jsonStr = extractJSON(textContent.text);
    const parsed = JSON.parse(jsonStr);
    return {
      question: parsed.question || question, // Fall back to original if not provided
      answer: parsed.answer || '',
      type: parsed.type === 'bidirectional' ? 'bidirectional' : 'basic',
    };
  } catch {
    throw new Error(`Failed to parse answer JSON: ${textContent.text.substring(0, 200)}`);
  }
}
