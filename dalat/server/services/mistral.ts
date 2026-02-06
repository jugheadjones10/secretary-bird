import { Mistral } from '@mistralai/mistralai';

let client: Mistral | null = null;

function getClient(): Mistral {
  if (!client) {
    if (!process.env.MISTRAL_API_KEY) {
      throw new Error('MISTRAL_API_KEY is not set in environment variables');
    }
    client = new Mistral({
      apiKey: process.env.MISTRAL_API_KEY,
    });
  }
  return client;
}

export interface OcrPage {
  pageNumber: number;
  markdown: string;
}

export interface OcrResult {
  pages: OcrPage[];
  totalPages: number;
}

export async function processWithMistralOCR(pdfBuffer: Buffer): Promise<OcrResult> {
  const mistral = getClient();

  // Convert buffer to base64
  const base64Pdf = pdfBuffer.toString('base64');
  const dataUrl = `data:application/pdf;base64,${base64Pdf}`;

  // Call Mistral OCR API
  const response = await mistral.ocr.process({
    model: 'mistral-ocr-latest',
    document: {
      type: 'document_url',
      documentUrl: dataUrl,
    },
  });

  // Parse the response into pages
  const pages: OcrPage[] = [];

  if (response.pages && Array.isArray(response.pages)) {
    for (let i = 0; i < response.pages.length; i++) {
      const page = response.pages[i];
      pages.push({
        pageNumber: i + 1,
        markdown: page.markdown || '',
      });
    }
  }

  return {
    pages,
    totalPages: pages.length,
  };
}
