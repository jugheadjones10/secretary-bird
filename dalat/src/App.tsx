import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels';
import crypto from 'crypto-js';
import { PdfViewer } from './components/PdfViewer';
import { MathContent } from './components/MathContent';
import { FileUpload } from './components/FileUpload';
import { FlashcardPanel } from './components/FlashcardPanel';
import { SecretaryBirdIcon } from './components/SecretaryBirdIcon';
import { useSyncScroll } from './hooks/useSyncScroll';
import { useFlashcards } from './hooks/useFlashcards';
import { usePromptSettings } from './hooks/usePromptSettings';

interface OcrPage {
  pageNumber: number;
  markdown: string;
}

interface OcrResult {
  pages: OcrPage[];
  totalPages: number;
}

function App() {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [pdfHash, setPdfHash] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMarkdownCollapsed, setIsMarkdownCollapsed] = useState(false);

  const { systemPrompt, isCustom, increaseDetailPrompt, atomisePrompt } = usePromptSettings();

  const {
    currentPage,
    pdfScrollToPage,
    mathScrollToPage,
    handlePdfPageChange,
    handleMathPageChange,
  } = useSyncScroll();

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
    generateFromSelection,
    generateFromQuestion,
    generateChildCard,
    updateFlashcard,
    deleteFlashcard,
    copyFlashcard,
    copyPageFlashcards,
    isPageGenerated,
  } = useFlashcards({
    pdfHash,
    contextMarkdown,
    pages: ocrResult?.pages || [],
    systemPrompt,
    increaseDetailPrompt,
    atomisePrompt,
  });

  const processFile = useCallback(async (selectedFile: File) => {
    setFile(selectedFile);
    setIsLoading(true);
    setError(null);

    try {
      // Compute PDF hash for caching
      const arrayBuffer = await selectedFile.arrayBuffer();
      const wordArray = crypto.lib.WordArray.create(arrayBuffer as unknown as number[]);
      const hash = crypto.MD5(wordArray).toString();
      setPdfHash(hash);

      const formData = new FormData();
      formData.append('pdf', selectedFile);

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
      console.error('Error processing PDF:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleReset = () => {
    setFile(null);
    setPdfHash(null);
    setOcrResult(null);
    setError(null);
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SecretaryBirdIcon size={32} />
          <h1 className="text-lg font-semibold text-gray-800">Secretary Bird</h1>
        </div>
        <div className="flex items-center gap-4">
          {file && (
            <>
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
                onClick={handleReset}
                className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded"
              >
                Upload New PDF
              </button>
            </>
          )}
          <button
            onClick={() => navigate('/prompt-settings')}
            className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded flex items-center gap-1"
          >
            <SettingsIcon className="w-4 h-4" />
            Prompt
            {isCustom && <span className="w-2 h-2 bg-purple-500 rounded-full" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {!file ? (
          <div className="h-full flex items-center justify-center p-8">
            <div className="max-w-md w-full">
              <div className="text-center mb-6">
                <SecretaryBirdIcon size={64} className="mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-800">Welcome to Secretary Bird</h2>
                <p className="text-gray-600 mt-2">
                  Upload a PDF to extract markdown with LaTeX and generate AI-powered flashcards.
                </p>
              </div>
              <FileUpload onFileSelect={processFile} isLoading={isLoading} />
              {error && (
                <div className="mt-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded">
                  {error}
                </div>
              )}
            </div>
          </div>
        ) : (
          <PanelGroup orientation="horizontal" className="h-full">
            {/* PDF Panel */}
            <Panel defaultSize={isMarkdownCollapsed ? 50 : 33} minSize={20}>
              <div className="h-full border-r">
                <PdfViewer
                  file={file}
                  onPageChange={handlePdfPageChange}
                  scrollToPage={pdfScrollToPage}
                />
              </div>
            </Panel>

            {/* Markdown Panel (collapsible) */}
            {!isMarkdownCollapsed && (
              <>
                <PanelResizeHandle className="w-1 bg-gray-200 hover:bg-blue-400 transition-colors cursor-col-resize" />
                <Panel defaultSize={33} minSize={15}>
                  <div className="h-full border-r">
                    {isLoading ? (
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
                        scrollKey={pdfHash || undefined}
                        onGenerateFromSelection={generateFromSelection}
                        selectedModel={selectedModel}
                        onModelChange={setSelectedModel}
                        isLoading={flashcardsLoading}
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

export default App;
