# Secretary Bird - Feature Specifications

## Overview
Secretary Bird is a PDF-to-Markdown converter with AI-powered flashcard generation, designed for studying mathematical and technical content.

---

## 1. Branding
- **App Name**: Secretary Bird
- **Icon**: Secretary bird illustration (SVG)
- **Title Update**: Change from "PDF to Markdown (with LaTeX)" to "Secretary Bird"

---

## 2. UI Layout

### Three-Panel Design
```
┌─────────────────┬─────────────────┬──────────────────┐
│                 │                 │                  │
│   PDF Viewer    │   Markdown      │   Flashcards     │
│   (left)        │   Output        │   Panel          │
│                 │   (center)      │   (right)        │
│                 │                 │                  │
└─────────────────┴─────────────────┴──────────────────┘
```

- **Left Panel**: Original PDF (unchanged from current)
- **Center Panel**: Extracted markdown with LaTeX (unchanged from current)
- **Right Panel**: Generated flashcards (new)

### Flashcard Panel Features
- Scrollable list of generated flashcards
- Flashcard editing happens in-place (remains on right panel)
- User can scroll PDF/markdown while editing to reference content

---

## 3. AI Flashcard Generation

### LLM Choice
- **Models**: User-selectable between:
  - Claude Sonnet 4.5 (cost-effective, faster)
  - Claude Opus 4 (highest quality, more expensive)
- **API**: Anthropic API
- **UI**: Model selector dropdown in flashcard panel header

### Generation Strategy
- **Page-by-page generation**: Generate flashcards for each page separately
- **Caching**: Cache generated flashcards by page hash to avoid redundant API calls
- **Context passing**:
  - Pass entire PDF content as context for cross-concept linking
  - If content too long (>100k tokens), intelligently truncate:
    - Keep current page in full
    - Keep surrounding subsection/section
    - Summarize distant content or omit

### Input to LLM
- Primary: Converted markdown/LaTeX text
- Optional: Page image if visual elements (diagrams, figures) might help

---

## 4. Flashcard Best Practices (for LLM Prompting)

These principles guide the LLM's flashcard generation:

1. **Atomic Cards**: Each card tests ONE idea, not a bundle. Atomic ≠ trivial.

2. **Multiple Representations**: For math content, create cards that express the same idea:
   - Algebraically
   - Geometrically
   - Verbally
   - "Why this is true" perspective

3. **Minimal Answers**: Trim notation and wording until the card is "clean". Goal: fast cue → core idea mapping.

4. **Forcing Function Cards**: For proofs, create:
   - One-sentence distillation cards
   - Visual/schematic representation cards

5. **Boundary Pushing**: Systematically vary assumptions:
   - Where does the result break?
   - How does it generalize?
   - What are counterexamples?
   - Why don't weaker conditions suffice?

6. **Elaborative Encoding**: Build rich associations:
   - Link facts to other facts
   - Ask reverse-direction questions
   - Create multiple triggers for same memory

7. **Hierarchy**: Atomic pieces first, then integrative cards that combine concepts.

---

## 5. Flashcard Format (Obsidian Spaced Repetition Compatible)

### Single-line Format
For Q&A that fits on one line:
```
Question text here::Answer text here
```

### Multi-line Format
For answers spanning multiple lines:
```
Question text here
?
Answer line 1
Answer line 2
Answer line 3
```

### Bidirectional Formats
- Single-line: `info 1:::info 2` (creates 2 cards)
- Multi-line: Use `??` separator

### LaTeX Support
- Inline math: `$...$`
- Display math: `$$...$$`
- These render in Obsidian with MathJax/KaTeX

---

## 6. Flashcard Display & Editing

### Display Mode
- Render MathJax in flashcard content
- Show question on top, answer below (collapsible?)
- Copy button on each card

### Edit Mode
Side-by-side editor:
```
┌─────────────────┬─────────────────┐
│   Raw Text      │   Live Preview  │
│   (editable)    │   (MathJax)     │
│                 │                 │
└─────────────────┴─────────────────┘
```
- Left: Textarea with markdown + LaTeX
- Right: Live MathJax-rendered preview
- Updates in real-time as user types

### Copy to Clipboard
- Copies in Obsidian SR format
- Single-line if Q&A fit on one line each
- Multi-line format with `?` otherwise

---

## 7. UI Component Library

### Reshaped Integration
- Install: `npm install reshaped`
- PostCSS config required
- Theme: Use "slate" theme
- Wrap app in `<Reshaped>` provider

### Key Components to Use
- Button, TextField, Textarea
- Card (for flashcards)
- Modal (for editing?)
- Tabs (for panel switching on mobile?)
- Tooltip (for copy feedback)

---

## 8. Backend API Endpoints

### Existing
- `POST /api/process-pdf` - OCR processing (keep as-is)

### New
- `POST /api/generate-flashcards` - Generate flashcards for a page
  - Input: `{ pageNumber, pageMarkdown, contextMarkdown, pageImageBase64? }`
  - Output: `{ flashcards: [{ id, question, answer, type }] }`
  - Caching: By hash of (pageNumber + pageMarkdown)

- `GET /api/flashcards/:pdfHash` - Get cached flashcards for entire PDF
- `PUT /api/flashcards/:pdfHash/:cardId` - Update a flashcard
- `DELETE /api/flashcards/:pdfHash/:cardId` - Delete a flashcard

---

## 9. Data Models

### Flashcard
```typescript
interface Flashcard {
  id: string;
  pageNumber: number;
  question: string;
  answer: string;
  type: 'basic' | 'bidirectional' | 'cloze';
  createdAt: string;
  updatedAt: string;
}

interface FlashcardSet {
  pdfHash: string;
  flashcards: Flashcard[];
  generatedPages: number[]; // Track which pages have been processed
}
```

---

## 10. Environment Variables

### Existing
- `MISTRAL_API_KEY` - For OCR

### New
- `ANTHROPIC_API_KEY` - For flashcard generation

---

## 11. File Storage

### Cache Structure
```
cache/
├── ocr/
│   └── {pdfHash}.json      # OCR results
└── flashcards/
    └── {pdfHash}.json      # Flashcard sets
```

---

## 12. Future Considerations (Out of Scope)

- Chapter detection from PDF structure
- Batch export of all flashcards
- Anki export format
- Spaced repetition within the app
- Multi-PDF support / library view
