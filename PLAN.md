# Secretary Bird - Implementation Plan

## Overview
Transform the PDF-to-Markdown app into "Secretary Bird" with AI-powered flashcard generation using Claude Sonnet 4.5.

---

## Phase 1: Backend Setup

### 1.1 Dependencies
```bash
npm install @anthropic-ai/sdk reshaped nanoid
```

### 1.2 New Files

**`server/services/anthropic.ts`** - Claude API integration
- Lazy-initialized Anthropic client (same pattern as Mistral)
- `generateFlashcardsForPage()` function with model parameter
- Supported models: `claude-sonnet-4-5-20250514` and `claude-opus-4-20250514`
- System prompt with flashcard best practices from SPECS.md
- Token-aware context truncation (keep current page full, summarize if >100k tokens)
- Text-only context (no images) for faster/cheaper generation

**Generation Behavior:**
- Auto-generate when user scrolls to a new page (if not already cached)
- Manual "Regenerate" button to create fresh cards for current page
- Flashcard panel filters to show current page's cards only

**`server/routes/flashcards.ts`** - API endpoints
- `POST /api/generate-flashcards` - Generate for a page (cached)
  - Accepts `model` parameter: `"sonnet"` or `"opus"`
- `GET /api/flashcards/:pdfHash` - Get all flashcards
- `PUT /api/flashcards/:pdfHash/:cardId` - Update flashcard
- `DELETE /api/flashcards/:pdfHash/:cardId` - Delete flashcard

### 1.3 Modifications
- Update `server/index.ts` to register flashcards router
- Update `server/routes/ocr.ts` cache path to `cache/ocr/`
- Add `ANTHROPIC_API_KEY` to `.env.example`

---

## Phase 2: Shared Code

### 2.1 Types
**`src/types/flashcard.ts`**
```typescript
interface Flashcard {
  id: string;
  pageNumber: number;
  question: string;
  answer: string;
  type: 'basic' | 'bidirectional';
}
```

### 2.2 Utilities
**`src/utils/flashcardFormat.ts`** - Obsidian SR format conversion
- Single-line: `Question::Answer`
- Multi-line: `Question\n?\nAnswer`
- Bidirectional: `:::` or `??`

---

## Phase 3: Frontend Components

### 3.1 Reshaped Setup
**`src/main.tsx`**
```tsx
import { Reshaped } from 'reshaped';
import 'reshaped/themes/reshaped/theme.css';

<Reshaped theme="reshaped">
  <App />
</Reshaped>
```

**`postcss.config.js`** (new)
```js
export { config as default } from "reshaped/config/postcss.js"
```

### 3.2 New Components

| Component | Purpose |
|-----------|---------|
| `FlashcardPanel.tsx` | Right panel with model selector (Sonnet/Opus), generate button, card list |
| `FlashcardCard.tsx` | Individual card display with MathJax, edit/delete/copy |
| `FlashcardEditor.tsx` | Side-by-side editor (raw text | live preview) |
| `MathJaxPreview.tsx` | Reusable MathJax renderer with debouncing |
| `SecretaryBirdIcon.tsx` | SVG brand icon |

### 3.3 Layout Change (App.tsx)
```
┌─────────┬─────────┬──────────┐
│   PDF   │ Markdown│Flashcards│
│  (33%)  │  (33%)  │  (33%)   │
└─────────┴─────────┴──────────┘
```

---

## Phase 4: Hooks & API

**`src/hooks/useFlashcards.ts`**
- Manages flashcard state for current PDF
- Handles generation, CRUD operations
- Clipboard integration

**`src/api/flashcards.ts`**
- API client functions for all endpoints

---

## Phase 5: Branding

- Update `index.html` title to "Secretary Bird"
- Add `public/secretary-bird.svg` favicon
- Update App.tsx header

---

## File Change Summary

### New Files (11)
```
server/services/anthropic.ts
server/routes/flashcards.ts
src/types/flashcard.ts
src/utils/flashcardFormat.ts
src/api/flashcards.ts
src/hooks/useFlashcards.ts
src/components/FlashcardPanel.tsx
src/components/FlashcardCard.tsx
src/components/FlashcardEditor.tsx
src/components/MathJaxPreview.tsx
src/components/SecretaryBirdIcon.tsx
public/secretary-bird.svg
postcss.config.js
```

### Modified Files (7)
```
package.json          - Add dependencies
.env.example          - Add ANTHROPIC_API_KEY
server/index.ts       - Register flashcards router
server/routes/ocr.ts  - Update cache path
src/main.tsx          - Add Reshaped provider
src/App.tsx           - 3-panel layout, branding
index.html            - Title & favicon
```

---

## Verification

1. **Backend**
   - `curl -X POST /api/generate-flashcards` returns flashcards
   - Caching works (second call returns cached result)
   - CRUD operations work

2. **Frontend**
   - 3-panel layout displays correctly
   - Generate button triggers flashcard creation
   - Flashcards render with MathJax
   - Edit mode shows live preview
   - Copy produces valid Obsidian SR format
   - Scroll sync still works between PDF and Markdown

3. **Edge Cases**
   - Long PDFs (context truncation)
   - Empty pages (no flashcards generated)
   - Network errors (graceful handling)
