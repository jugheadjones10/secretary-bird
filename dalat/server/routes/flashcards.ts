import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { generateFlashcardsForPage, generateChildFlashcards, generateFlashcardsFromSelection, generateAnswerForQuestion, Flashcard, FlashcardSet, ChildCardType } from '../services/anthropic';
import { nanoid } from 'nanoid';

const router = Router();

const FLASHCARD_CACHE_DIR = path.join(process.cwd(), 'cache', 'flashcards');

// Ensure cache directory exists
if (!fs.existsSync(FLASHCARD_CACHE_DIR)) {
  fs.mkdirSync(FLASHCARD_CACHE_DIR, { recursive: true });
}

function getFlashcardSet(pdfHash: string): FlashcardSet | null {
  const cachePath = path.join(FLASHCARD_CACHE_DIR, `${pdfHash}.json`);
  if (fs.existsSync(cachePath)) {
    const data = fs.readFileSync(cachePath, 'utf-8');
    return JSON.parse(data);
  }
  return null;
}

function saveFlashcardSet(flashcardSet: FlashcardSet): void {
  const cachePath = path.join(FLASHCARD_CACHE_DIR, `${flashcardSet.pdfHash}.json`);
  fs.writeFileSync(cachePath, JSON.stringify(flashcardSet, null, 2));
}

function getPageCacheKey(pdfHash: string, pageNumber: number, pageMarkdown: string): string {
  const content = `${pdfHash}-${pageNumber}-${pageMarkdown}`;
  return crypto.createHash('md5').update(content).digest('hex');
}

// Generate flashcards for a page
router.post('/generate-flashcards', async (req, res) => {
  try {
    const { pdfHash, pageNumber, pageMarkdown, contextMarkdown, model = 'sonnet', systemPrompt } = req.body;

    if (!pdfHash || !pageNumber || !pageMarkdown) {
      return res.status(400).json({
        error: 'Missing required fields: pdfHash, pageNumber, pageMarkdown',
      });
    }

    // Validate model choice
    if (model !== 'sonnet' && model !== 'opus') {
      return res.status(400).json({
        error: 'Invalid model. Must be "sonnet" or "opus"',
      });
    }

    // Get existing flashcard set or create new one
    let flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      flashcardSet = {
        pdfHash,
        flashcards: [],
        generatedPages: [],
      };
    }

    // Check if page was already generated (unless force regenerate)
    const forceRegenerate = req.body.forceRegenerate === true;
    if (!forceRegenerate && flashcardSet.generatedPages.includes(pageNumber)) {
      // Return existing flashcards for this page
      const pageFlashcards = flashcardSet.flashcards.filter(f => f.pageNumber === pageNumber);
      return res.json({ flashcards: pageFlashcards, cached: true });
    }

    console.log(`Generating flashcards for page ${pageNumber} using ${model}`);

    // Generate new flashcards
    const newFlashcards = await generateFlashcardsForPage(
      pageNumber,
      pageMarkdown,
      contextMarkdown || pageMarkdown,
      model,
      systemPrompt
    );

    // Remove old flashcards for this page (if regenerating)
    flashcardSet.flashcards = flashcardSet.flashcards.filter(f => f.pageNumber !== pageNumber);

    // Add new flashcards
    flashcardSet.flashcards.push(...newFlashcards);

    // Mark page as generated
    if (!flashcardSet.generatedPages.includes(pageNumber)) {
      flashcardSet.generatedPages.push(pageNumber);
      flashcardSet.generatedPages.sort((a, b) => a - b);
    }

    // Save to cache
    saveFlashcardSet(flashcardSet);

    return res.json({ flashcards: newFlashcards, cached: false });
  } catch (error) {
    console.error('Flashcard generation error:', error);

    // Check for authentication errors from Anthropic
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('authentication_error') || errorMessage.includes('invalid x-api-key') || errorMessage.includes('401')) {
      return res.status(500).json({
        error: 'Failed to generate flashcards',
        message: 'API authentication failed. Please check your ANTHROPIC_API_KEY.',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate flashcards',
      message: errorMessage,
    });
  }
});

// Generate child flashcard(s) from a parent
router.post('/generate-child-flashcard', async (req, res) => {
  try {
    const { pdfHash, parentFlashcard, pageMarkdown, childType, model = 'sonnet', customPrompt } = req.body;

    if (!pdfHash || !parentFlashcard || !pageMarkdown || !childType) {
      return res.status(400).json({
        error: 'Missing required fields: pdfHash, parentFlashcard, pageMarkdown, childType',
      });
    }

    // Validate model choice
    if (model !== 'sonnet' && model !== 'opus') {
      return res.status(400).json({
        error: 'Invalid model. Must be "sonnet" or "opus"',
      });
    }

    // Validate child type
    if (childType !== 'increase-detail' && childType !== 'atomise' && childType !== 'custom-edit') {
      return res.status(400).json({
        error: 'Invalid childType. Must be "increase-detail", "atomise", or "custom-edit"',
      });
    }

    // custom-edit requires customPrompt
    if (childType === 'custom-edit' && !customPrompt) {
      return res.status(400).json({
        error: 'customPrompt is required for custom-edit type',
      });
    }

    console.log(`Generating ${childType} child flashcard(s) using ${model}`);

    // Generate the child flashcard(s)
    const childFlashcards = await generateChildFlashcards(
      parentFlashcard,
      pageMarkdown,
      childType as ChildCardType,
      model,
      customPrompt
    );

    // Get existing flashcard set and add the children
    let flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      flashcardSet = {
        pdfHash,
        flashcards: [],
        generatedPages: [],
      };
    }

    // Add child flashcards to the set
    flashcardSet.flashcards.push(...childFlashcards);

    // Save to cache
    saveFlashcardSet(flashcardSet);

    return res.json({ flashcards: childFlashcards });
  } catch (error) {
    console.error('Child flashcard generation error:', error);

    // Check for authentication errors from Anthropic
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('authentication_error') || errorMessage.includes('invalid x-api-key') || errorMessage.includes('401')) {
      return res.status(500).json({
        error: 'Failed to generate child flashcard',
        message: 'API authentication failed. Please check your ANTHROPIC_API_KEY.',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate child flashcard',
      message: errorMessage,
    });
  }
});

// Generate flashcards from selected text
router.post('/generate-from-selection', async (req, res) => {
  try {
    const { pdfHash, selectedText, instructions, pageNumber, model = 'sonnet', systemPrompt } = req.body;

    if (!pdfHash || !selectedText || !pageNumber) {
      return res.status(400).json({
        error: 'Missing required fields: pdfHash, selectedText, pageNumber',
      });
    }

    // Validate model choice
    if (model !== 'sonnet' && model !== 'opus') {
      return res.status(400).json({
        error: 'Invalid model. Must be "sonnet" or "opus"',
      });
    }

    console.log(`Generating flashcards from selection on page ${pageNumber} using ${model}`);

    // Generate flashcards from selection
    const newFlashcards = await generateFlashcardsFromSelection(
      pageNumber,
      selectedText,
      instructions,
      model,
      systemPrompt
    );

    // Get existing flashcard set or create new one
    let flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      flashcardSet = {
        pdfHash,
        flashcards: [],
        generatedPages: [],
      };
    }

    // Add new flashcards
    flashcardSet.flashcards.push(...newFlashcards);

    // Save to cache
    saveFlashcardSet(flashcardSet);

    return res.json({ flashcards: newFlashcards, cached: false });
  } catch (error) {
    console.error('Selection flashcard generation error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('authentication_error') || errorMessage.includes('invalid x-api-key') || errorMessage.includes('401')) {
      return res.status(500).json({
        error: 'Failed to generate flashcards',
        message: 'API authentication failed. Please check your ANTHROPIC_API_KEY.',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate flashcards from selection',
      message: errorMessage,
    });
  }
});

// Generate a flashcard from a user-provided question (LLM generates the answer)
router.post('/generate-from-question', async (req, res) => {
  try {
    const { pdfHash, question, pageNumber, pageMarkdown, contextMarkdown, model = 'sonnet' } = req.body;

    if (!pdfHash || !question || !pageNumber || !pageMarkdown) {
      return res.status(400).json({
        error: 'Missing required fields: pdfHash, question, pageNumber, pageMarkdown',
      });
    }

    // Validate model choice
    if (model !== 'sonnet' && model !== 'opus') {
      return res.status(400).json({
        error: 'Invalid model. Must be "sonnet" or "opus"',
      });
    }

    console.log(`Generating flashcard from question on page ${pageNumber} using ${model}`);

    // Generate the flashcard (LLM may refine the question)
    const { question: refinedQuestion, answer, type } = await generateAnswerForQuestion(
      question,
      pageMarkdown,
      contextMarkdown || pageMarkdown,
      model
    );

    // Create the flashcard with the (potentially refined) question
    const now = new Date().toISOString();
    const flashcard: Flashcard = {
      id: nanoid(),
      pageNumber,
      question: refinedQuestion,
      answer,
      type,
      sourceType: 'question',
      createdAt: now,
      updatedAt: now,
    };

    // Get existing flashcard set or create new one
    let flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      flashcardSet = {
        pdfHash,
        flashcards: [],
        generatedPages: [],
      };
    }

    // Add the new flashcard
    flashcardSet.flashcards.push(flashcard);

    // Save to cache
    saveFlashcardSet(flashcardSet);

    return res.json({ flashcard });
  } catch (error) {
    console.error('Question-to-flashcard generation error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes('authentication_error') || errorMessage.includes('invalid x-api-key') || errorMessage.includes('401')) {
      return res.status(500).json({
        error: 'Failed to generate flashcard',
        message: 'API authentication failed. Please check your ANTHROPIC_API_KEY.',
      });
    }

    return res.status(500).json({
      error: 'Failed to generate flashcard from question',
      message: errorMessage,
    });
  }
});

// Get all flashcards for a PDF
router.get('/flashcards/:pdfHash', (req, res) => {
  try {
    const { pdfHash } = req.params;
    const flashcardSet = getFlashcardSet(pdfHash);

    if (!flashcardSet) {
      return res.json({
        pdfHash,
        flashcards: [],
        generatedPages: [],
      });
    }

    return res.json(flashcardSet);
  } catch (error) {
    console.error('Get flashcards error:', error);
    return res.status(500).json({
      error: 'Failed to get flashcards',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Update a flashcard
router.put('/flashcards/:pdfHash/:cardId', (req, res) => {
  try {
    const { pdfHash, cardId } = req.params;
    const { question, answer, type } = req.body;

    const flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      return res.status(404).json({ error: 'Flashcard set not found' });
    }

    const cardIndex = flashcardSet.flashcards.findIndex(f => f.id === cardId);
    if (cardIndex === -1) {
      return res.status(404).json({ error: 'Flashcard not found' });
    }

    // Update fields
    if (question !== undefined) flashcardSet.flashcards[cardIndex].question = question;
    if (answer !== undefined) flashcardSet.flashcards[cardIndex].answer = answer;
    if (type !== undefined) flashcardSet.flashcards[cardIndex].type = type;
    flashcardSet.flashcards[cardIndex].updatedAt = new Date().toISOString();

    // Save
    saveFlashcardSet(flashcardSet);

    return res.json(flashcardSet.flashcards[cardIndex]);
  } catch (error) {
    console.error('Update flashcard error:', error);
    return res.status(500).json({
      error: 'Failed to update flashcard',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Delete a flashcard
router.delete('/flashcards/:pdfHash/:cardId', (req, res) => {
  try {
    const { pdfHash, cardId } = req.params;

    const flashcardSet = getFlashcardSet(pdfHash);
    if (!flashcardSet) {
      return res.status(404).json({ error: 'Flashcard set not found' });
    }

    const cardIndex = flashcardSet.flashcards.findIndex(f => f.id === cardId);
    if (cardIndex === -1) {
      return res.status(404).json({ error: 'Flashcard not found' });
    }

    // Remove the card
    flashcardSet.flashcards.splice(cardIndex, 1);

    // Save
    saveFlashcardSet(flashcardSet);

    return res.json({ success: true });
  } catch (error) {
    console.error('Delete flashcard error:', error);
    return res.status(500).json({
      error: 'Failed to delete flashcard',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export { router as flashcardsRouter };
