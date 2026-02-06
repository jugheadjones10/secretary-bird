import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { processWithMistralOCR, OcrResult } from '../services/mistral';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

const CACHE_DIR = path.join(process.cwd(), 'cache');

// Ensure cache directory exists
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

function getCacheKey(buffer: Buffer): string {
  return crypto.createHash('md5').update(buffer).digest('hex');
}

function getCachedResult(cacheKey: string): OcrResult | null {
  const cachePath = path.join(CACHE_DIR, `${cacheKey}.json`);
  if (fs.existsSync(cachePath)) {
    const data = fs.readFileSync(cachePath, 'utf-8');
    return JSON.parse(data);
  }
  return null;
}

function saveToCache(cacheKey: string, result: OcrResult): void {
  const cachePath = path.join(CACHE_DIR, `${cacheKey}.json`);
  fs.writeFileSync(cachePath, JSON.stringify(result, null, 2));
}

router.post('/process-pdf', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file provided' });
    }

    const pdfBuffer = req.file.buffer;
    const cacheKey = getCacheKey(pdfBuffer);

    // Check cache first
    const cachedResult = getCachedResult(cacheKey);
    if (cachedResult) {
      console.log(`Cache hit for ${cacheKey}`);
      return res.json(cachedResult);
    }

    console.log(`Processing PDF (cache key: ${cacheKey})`);
    const result = await processWithMistralOCR(pdfBuffer);

    // Save to cache
    saveToCache(cacheKey, result);

    return res.json(result);
  } catch (error) {
    console.error('OCR processing error:', error);
    return res.status(500).json({
      error: 'Failed to process PDF',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as ocrRouter };
