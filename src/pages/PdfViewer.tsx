import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels';
import { PdfViewer as PdfViewerComponent } from '../components/PdfViewer';
import { MathContent } from '../components/MathContent';
import { FlashcardPanel } from '../components/FlashcardPanel';
import { SecretaryBirdIcon } from '../components/SecretaryBirdIcon';
import { useSyncScroll } from '../hooks/useSyncScroll';
import { useFlashcards } from '../hooks/useFlashcards';
import { usePromptSettings } from '../hooks/usePromptSettings';
import {
  getPdf,
  updatePdfOcr,
  arrayBufferToFile,
  type StoredPdf,
} from '../lib/pdfStorage';

interface OcrPage {
  pageNumber: number;
  markdown: string;
}

interface OcrResult {
  pages: OcrPage[];
  totalPages: number;
}

export function PdfViewerPage() {
  const navigate = useNavigate();
  const { pdfHash } = useParams<{ pdfHash: string }>();
  const [searchParams] = useSearchParams();

  // Get initial page from URL params (for returning from prompt editor)
  const initialPage = parseInt(searchParams.get('page') || '1', 10) || 1;

  const [storedPdf, setStoredPdf] = useState<StoredPdf | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMarkdownCollapsed, setIsMarkdownCollapsed] = useState(() => {
    // Restore collapsed state from sessionStorage
    return sessionStorage.getItem('markdown-collapsed') === 'true';
  });

  const { systemPrompt, increaseDetailPrompt, atomisePrompt, isCustom, isIncreaseDetailCustom, isAtomiseCustom } = usePromptSettings();

  // Persist markdown collapsed state
  useEffect(() => {
    sessionStorage.setItem('markdown-collapsed', String(isMarkdownCollapsed));
  }, [isMarkdownCollapsed]);

  const {
    currentPage,
    pdfScrollToPage,
    mathScrollToPage,
    handlePdfPageChange,
    handleMathPageChange,
  } = useSyncScroll(initialPage);

  // Highlight sync state
  const [highlightForMarkdown, setHighlightForMarkdown] = useState<{
    text: string;
    pageNumber: number;
  } | null>(null);
  const [highlightForPdf, setHighlightForPdf] = useState<{
    text: string;
    pageNumber: number;
  } | null>(null);

  // Handle text selection in PDF -> highlight in markdown
  const handlePdfTextSelect = useCallback((text: string, pageNumber: number) => {
    if (!text.trim() || text.length < 3) {
      setHighlightForMarkdown(null);
      return;
    }
    // Clear PDF highlight when selecting in PDF
    setHighlightForPdf(null);
    setHighlightForMarkdown({ text: text.trim(), pageNumber });
  }, []);

  // Handle text selection in markdown -> highlight in PDF
  const handleMarkdownTextSelect = useCallback((text: string, pageNumber: number) => {
    if (!text.trim() || text.length < 3) {
      setHighlightForPdf(null);
      return;
    }
    // Clear markdown highlight when selecting in markdown
    setHighlightForMarkdown(null);
    setHighlightForPdf({ text: text.trim(), pageNumber });
  }, []);

  // Load PDF from IndexedDB
  useEffect(() => {
    if (!pdfHash) {
      navigate('/');
      return;
    }

    const loadPdf = async () => {
      try {
        const pdf = await getPdf(pdfHash);
        if (!pdf) {
          setError('PDF not found');
          return;
        }

        setStoredPdf(pdf);
        setFile(arrayBufferToFile(pdf.data, pdf.name));

        if (pdf.ocrResult) {
          setOcrResult(pdf.ocrResult);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load PDF');
        console.error('Load PDF error:', err);
      } finally {
        setIsLoadingPdf(false);
      }
    };

    loadPdf();
  }, [pdfHash, navigate]);

  // Process PDF with OCR if not already processed
  useEffect(() => {
    if (!file || ocrResult || isProcessing || !pdfHash) return;

    const processPdf = async () => {
      setIsProcessing(true);
      setError(null);

      try {
        const formData = new FormData();
        formData.append('pdf', file);

        const response = await fetch('/api/process-pdf', {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to process PDF');
        }

        const result: OcrResult = await response.json();
        setOcrResult(result);

        // Save OCR result to IndexedDB
        await updatePdfOcr(pdfHash, result);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error occurred');
        console.error('Error processing PDF:', err);
      } finally {
        setIsProcessing(false);
      }
    };

    processPdf();
  }, [file, ocrResult, isProcessing, pdfHash]);

  // Compute full context markdown for flashcard generation
  const contextMarkdown = useMemo(() => {
    if (!ocrResult?.pages) return '';
    return ocrResult.pages.map(p => `## Page ${p.pageNumber}\n\n${p.markdown}`).join('\n\n---\n\n');
  }, [ocrResult]);

  // Flashcard hook
  const {
    flashcards,
    isLoading: flashcardsLoading,
    generatingChildForCardId,
    error: flashcardsError,
    selectedModel,
    setSelectedModel,
    generateForPage,
    generateChildCard,
    generateFromQuestion,
    updateFlashcard,
    deleteFlashcard,
    copyFlashcard,
    copyPageFlashcards,
    isPageGenerated,
  } = useFlashcards({
    pdfHash: pdfHash || null,
    contextMarkdown,
    pages: ocrResult?.pages || [],
    systemPrompt,
    increaseDetailPrompt,
    atomisePrompt,
  });

  if (isLoadingPdf) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
          <span className="text-gray-600">Loading PDF...</span>
        </div>
      </div>
    );
  }

  if (error && !file) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="p-4 bg-red-100 border border-red-300 text-red-700 rounded max-w-md mb-4">
            {error}
          </div>
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/')}
            className="p-1 hover:bg-gray-100 rounded"
            title="Back to Home"
          >
            <BackIcon className="w-5 h-5 text-gray-600" />
          </button>
          <SecretaryBirdIcon size={32} />
          <div className="flex flex-col">
            <h1 className="text-lg font-semibold text-gray-800 leading-tight">
              {storedPdf?.name || 'PDF Viewer'}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">
            Page {currentPage}
            {ocrResult && ` / ${ocrResult.totalPages}`}
          </span>
          <button
            onClick={() => setIsMarkdownCollapsed(!isMarkdownCollapsed)}
            className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded flex items-center gap-1"
            title={isMarkdownCollapsed ? 'Show Markdown' : 'Hide Markdown'}
          >
            {isMarkdownCollapsed ? (
              <>
                <ExpandIcon className="w-4 h-4" />
                Show Markdown
              </>
            ) : (
              <>
                <CollapseIcon className="w-4 h-4" />
                Hide Markdown
              </>
            )}
          </button>
          <button
            onClick={() => navigate(`/prompt-settings?returnTo=/pdf/${pdfHash}&page=${currentPage}`)}
            className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded flex items-center gap-1"
          >
            <SettingsIcon className="w-4 h-4" />
            Prompt
            {(isCustom || isIncreaseDetailCustom || isAtomiseCustom) && <span className="w-2 h-2 bg-purple-500 rounded-full" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {file && (
          <PanelGroup orientation="horizontal" className="h-full">
            {/* PDF Panel */}
            <Panel defaultSize={isMarkdownCollapsed ? 50 : 33} minSize={20}>
              <div className="h-full border-r">
                <PdfViewerComponent
                  file={file}
                  onPageChange={handlePdfPageChange}
                  scrollToPage={pdfScrollToPage}
                  scrollKey={pdfHash}
                  onTextSelect={handlePdfTextSelect}
                  highlightText={highlightForPdf?.text}
                  highlightPageNumber={highlightForPdf?.pageNumber}
                />
              </div>
            </Panel>

            {/* Markdown Panel (collapsible) */}
            {!isMarkdownCollapsed && (
              <>
                <PanelResizeHandle className="w-1 bg-gray-200 hover:bg-blue-400 transition-colors cursor-col-resize" />
                <Panel defaultSize={33} minSize={15}>
                  <div className="h-full border-r">
                    {isProcessing ? (
                      <div className="h-full flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500"></div>
                          <span className="text-gray-600">Processing with Mistral OCR...</span>
                        </div>
                      </div>
                    ) : error ? (
                      <div className="h-full flex items-center justify-center p-8">
                        <div className="p-4 bg-red-100 border border-red-300 text-red-700 rounded max-w-md">
                          <p className="font-medium">Error processing PDF:</p>
                          <p className="mt-1 text-sm">{error}</p>
                        </div>
                      </div>
                    ) : (
                      <MathContent
                        pages={ocrResult?.pages || []}
                        onPageChange={handleMathPageChange}
                        scrollToPage={mathScrollToPage}
                        scrollKey={pdfHash}
                        selectedModel={selectedModel}
                        onModelChange={setSelectedModel}
                        isLoading={flashcardsLoading}
                        onHighlightSelect={handleMarkdownTextSelect}
                        highlightText={highlightForMarkdown?.text}
                        highlightPageNumber={highlightForMarkdown?.pageNumber}
                      />
                    )}
                  </div>
                </Panel>
              </>
            )}

            <PanelResizeHandle className="w-1 bg-gray-200 hover:bg-blue-400 transition-colors cursor-col-resize" />

            {/* Flashcard Panel */}
            <Panel defaultSize={isMarkdownCollapsed ? 50 : 33} minSize={20}>
              <div className="h-full">
                <FlashcardPanel
                  flashcards={flashcards}
                  currentPage={currentPage}
                  isLoading={flashcardsLoading}
                  generatingChildForCardId={generatingChildForCardId}
                  error={flashcardsError}
                  selectedModel={selectedModel}
                  onModelChange={setSelectedModel}
                  onGenerate={generateForPage}
                  onGenerateChild={generateChildCard}
                  onGenerateFromQuestion={generateFromQuestion}
                  onUpdate={updateFlashcard}
                  onDelete={deleteFlashcard}
                  onCopy={copyFlashcard}
                  onCopyPage={copyPageFlashcards}
                  isPageGenerated={isPageGenerated}
                />
              </div>
            </Panel>
          </PanelGroup>
        )}
      </main>
    </div>
  );
}

// Icon components
function BackIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 19l-7-7 7-7"
      />
    </svg>
  );
}

function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

function CollapseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
      />
    </svg>
  );
}

function ExpandIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 5l7 7-7 7M5 5l7 7-7 7"
      />
    </svg>
  );
}
