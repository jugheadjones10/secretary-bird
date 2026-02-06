# LLM Context Flow for Flashcard Generation

This document explains how context is gathered and passed to Claude for flashcard generation.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (React)                               │
│                                                                          │
│  useFlashcards hook                                                      │
│    ├── pdfHash (unique identifier for the PDF)                          │
│    ├── contextMarkdown (full document text from Mistral OCR)            │
│    └── pages[] (array of {pageNumber, markdown} per page)               │
│                                                                          │
│  When user views page N:                                                 │
│    → generateForPage(pageNumber) called                                  │
│    → Sends: pdfHash, pageNumber, pageMarkdown, contextMarkdown, model   │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ POST /api/generate-flashcards
┌─────────────────────────────────────────────────────────────────────────┐
│                           BACKEND (Express)                              │
│                                                                          │
│  flashcards.ts route handler:                                            │
│    1. Receives: pdfHash, pageNumber, pageMarkdown, contextMarkdown      │
│    2. Checks cache (returns cached if exists & !forceRegenerate)        │
│    3. Calls generateFlashcardsForPage()                                 │
│    4. Saves to cache, returns flashcards                                │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        anthropic.ts service                              │
│                                                                          │
│  1. Truncate context if needed (see below)                              │
│  2. Build user prompt with context + current page                       │
│  3. Call Claude API with system prompt + user prompt                    │
│  4. Parse JSON response → Flashcard objects                             │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Context Inputs

### 1. `contextMarkdown` (Full Document)
The complete markdown output from Mistral OCR for the entire PDF. This provides:
- Definitions from earlier pages
- Theorems and concepts the current page might reference
- Overall document structure and narrative

### 2. `pageMarkdown` (Current Page)
The specific page content the LLM should focus on when generating flashcards.

### 3. `pageNumber`
Used to identify which page the flashcards belong to.

---

## Context Truncation Strategy

If the full document exceeds ~80,000 tokens (~320,000 characters), we truncate intelligently:

```typescript
function truncateContext(fullContext: string, currentPageContent: string, maxTokens: number = 80000): string {
  // Rough estimate: 4 characters per token
  const estimatedTokens = fullContext.length / 4;

  if (estimatedTokens <= maxTokens) {
    return fullContext;  // No truncation needed
  }

  // Find position of current page in full context
  const currentPageIndex = fullContext.indexOf(currentPageContent);

  if (currentPageIndex === -1) {
    // Current page not found, truncate from start
    const maxChars = maxTokens * 4;
    return fullContext.substring(0, maxChars) + '\n\n[Content truncated due to length...]';
  }

  // Keep current page + surrounding context
  // Split remaining space: 40% before, 40% after (20% reserved for current page)
  const maxChars = maxTokens * 4;
  const currentPageChars = currentPageContent.length;
  const remainingChars = maxChars - currentPageChars;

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
```

**Key points:**
- Current page is always included in full
- Surrounding context is preserved (40% before, 40% after)
- Markers indicate when content is omitted

---

## System Prompt

```
You are an expert at creating high-quality flashcards for studying mathematical and technical content. Your flashcards will be used with the Obsidian Spaced Repetition plugin.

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
```json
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
```

Important:
- Generate 3-8 flashcards per page depending on content density
- Focus on the key concepts, definitions, theorems, and their interpretations
- Include both "what" cards (definitions) and "why" cards (intuition/understanding)
- For proofs, create cards about the key insight, not step-by-step memorization
- Use LaTeX for all mathematical notation
- Return ONLY the JSON array, no other text
```

---

## User Prompt Template

```
Generate flashcards for the following page content. This is page ${pageNumber}.

## Full Document Context (for understanding relationships between concepts):
${truncatedContext}

## Current Page Content (focus your flashcards on this):
${pageMarkdown}

Generate high-quality flashcards following the best practices. Return only a JSON array.
```

---

## API Call Structure

```typescript
const response = await anthropic.messages.create({
  model: MODEL_MAP[model],  // 'claude-sonnet-4-5' or 'claude-opus-4-5'
  max_tokens: 4096,
  messages: [
    {
      role: 'user',
      content: userPrompt,
    },
  ],
  system: SYSTEM_PROMPT,
});
```

---

## Response Parsing

The LLM response is parsed to extract JSON:

```typescript
// Try to extract JSON from response (might be wrapped in markdown code blocks)
let jsonStr = textContent.text;
const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
if (jsonMatch) {
  jsonStr = jsonMatch[1];
}
flashcardsData = JSON.parse(jsonStr.trim());
```

Each flashcard is then enriched with metadata:

```typescript
const flashcards: Flashcard[] = flashcardsData.map(card => ({
  id: nanoid(),           // Unique ID
  pageNumber,             // Which page it came from
  question: card.question,
  answer: card.answer,
  type: card.type || 'basic',
  createdAt: now,
  updatedAt: now,
}));
```

---

## Caching Strategy

Flashcards are cached per-PDF in `cache/flashcards/{pdfHash}.json`:

```json
{
  "pdfHash": "abc123...",
  "flashcards": [
    { "id": "...", "pageNumber": 1, "question": "...", "answer": "...", ... },
    { "id": "...", "pageNumber": 1, "question": "...", "answer": "...", ... },
    { "id": "...", "pageNumber": 2, "question": "...", "answer": "...", ... }
  ],
  "generatedPages": [1, 2]
}
```

- When a page is requested, check if `generatedPages` includes it
- If cached and not `forceRegenerate`, return cached flashcards
- If regenerating, remove old flashcards for that page before adding new ones

---

## Data Flow Summary

```
1. User uploads PDF
   └── Mistral OCR extracts markdown for entire PDF
       └── Stored as contextMarkdown + pages[]

2. User views page N (or clicks "Generate")
   └── Frontend calls generateFlashcardsAPI(pdfHash, pageNumber, pageMarkdown, contextMarkdown, model)

3. Backend receives request
   ├── Check cache → return if exists
   └── If not cached:
       ├── Truncate context if >80k tokens
       ├── Build prompt: system + user (with context + current page)
       ├── Call Claude API
       ├── Parse JSON response
       ├── Add metadata (id, timestamps)
       ├── Save to cache
       └── Return flashcards

4. Frontend receives flashcards
   └── Displays in FlashcardPanel with MathJax rendering
```

---

## Model Options

| Choice | Model ID | Use Case |
|--------|----------|----------|
| `sonnet` | `claude-sonnet-4-5` | Default, fast, cost-effective |
| `opus` | `claude-opus-4-5` | Higher quality, more nuanced cards |
