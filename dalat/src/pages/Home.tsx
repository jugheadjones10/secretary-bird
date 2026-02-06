import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import crypto from 'crypto-js';
import { Button, Text, Card } from 'reshaped';
import { SecretaryBirdIcon } from '../components/SecretaryBirdIcon';
import { FileUpload } from '../components/FileUpload';
import {
  getAllPdfs,
  savePdf,
  deletePdf,
  type StoredPdf,
} from '../lib/pdfStorage';
import { usePromptSettings } from '../hooks/usePromptSettings';

export function Home() {
  const navigate = useNavigate();
  const [pdfs, setPdfs] = useState<StoredPdf[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isCustom } = usePromptSettings();

  // Load all PDFs on mount
  useEffect(() => {
    loadPdfs();
  }, []);

  const loadPdfs = async () => {
    try {
      const allPdfs = await getAllPdfs();
      setPdfs(allPdfs);
    } catch (err) {
      console.error('Failed to load PDFs:', err);
      setError('Failed to load PDFs');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSelect = useCallback(async (file: File) => {
    setIsUploading(true);
    setError(null);

    try {
      // Compute hash
      const arrayBuffer = await file.arrayBuffer();
      const wordArray = crypto.lib.WordArray.create(arrayBuffer as unknown as number[]);
      const hash = crypto.MD5(wordArray).toString();

      // Save to IndexedDB
      await savePdf(hash, file.name, arrayBuffer);

      // Navigate to the PDF viewer
      navigate(`/pdf/${hash}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload PDF');
      console.error('Upload error:', err);
    } finally {
      setIsUploading(false);
    }
  }, [navigate]);

  const handleDelete = async (hash: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!window.confirm('Delete this PDF and all its flashcards?')) return;

    try {
      await deletePdf(hash);
      setPdfs(prev => prev.filter(p => p.hash !== hash));
    } catch (err) {
      console.error('Failed to delete PDF:', err);
      setError('Failed to delete PDF');
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SecretaryBirdIcon size={32} />
          <h1 className="text-lg font-semibold text-gray-800">Secretary Bird</h1>
        </div>
        <button
          onClick={() => navigate('/prompt-settings')}
          className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded flex items-center gap-1"
        >
          <SettingsIcon className="w-4 h-4" />
          Prompt
          {isCustom && <span className="w-2 h-2 bg-purple-500 rounded-full" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto p-6">
        {/* Welcome Section */}
        <div className="text-center mb-8">
          <SecretaryBirdIcon size={64} className="mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-gray-800">Welcome to Secretary Bird</h2>
          <p className="text-gray-600 mt-2">
            Upload PDFs to extract markdown with LaTeX and generate AI-powered flashcards.
          </p>
        </div>

        {/* Upload Section */}
        <div className="mb-8">
          <FileUpload onFileSelect={handleFileSelect} isLoading={isUploading} />
          {error && (
            <div className="mt-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded">
              {error}
            </div>
          )}
        </div>

        {/* PDF List */}
        <div>
          <Text variant="body-1" weight="medium" className="mb-4">
            Your PDFs ({pdfs.length})
          </Text>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            </div>
          ) : pdfs.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <DocumentIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No PDFs yet. Upload one to get started!</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {pdfs.map(pdf => (
                <Card
                  key={pdf.hash}
                  padding={4}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => navigate(`/pdf/${pdf.hash}`)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="p-2 bg-red-100 rounded">
                        <PdfIcon className="w-6 h-6 text-red-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Text variant="body-2" weight="medium" className="truncate">
                          {pdf.name}
                        </Text>
                        <div className="flex items-center gap-3 mt-1">
                          <Text variant="caption-1" color="neutral-faded">
                            {formatDate(pdf.updatedAt)}
                          </Text>
                          {pdf.ocrResult && (
                            <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded">
                              {pdf.ocrResult.totalPages} pages
                            </span>
                          )}
                          {!pdf.ocrResult && (
                            <span className="text-xs px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded">
                              Not processed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="small"
                        variant="outline"
                        onClick={() => navigate(`/pdf/${pdf.hash}`)}
                      >
                        Open
                      </Button>
                      <Button
                        size="small"
                        variant="ghost"
                        color="critical"
                        onClick={(e) => handleDelete(pdf.hash, e)}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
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

function DocumentIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

function PdfIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 2l5 5h-5V4zM8.5 13H10v4H8.5v-1.5h-1V17H6v-4h1.5v1.5h1V13zm9 .5V17h-1.5v-1h-2v1H12.5v-3.5c0-.6.4-1 1-1h3c.5 0 1 .4 1 1zm-1.5 1v-.5h-2v.5h2z"/>
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  );
}
