import { useRef, useEffect, useState, useMemo } from 'react';
import { SelectionCardModal } from './SelectionCardModal';
import type { ModelChoice } from '../types/flashcard';

interface OcrPage {
  pageNumber: number;
  markdown: string;
}

interface HighlightedPage extends OcrPage {
  highlightedMarkdown: {
    before: string;
    match: string;
    after: string;
  } | null;
}

interface MathContentProps {
  pages: OcrPage[];
  onPageChange?: (pageNumber: number) => void;
  scrollToPage?: number;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  scrollKey?: string; // Key for persisting scroll position (e.g., pdfHash)
  onGenerateFromSelection?: (selectedText: string, instructions: string | undefined, pageNumber: number) => Promise<void>;
  selectedModel: ModelChoice;
  onModelChange: (model: ModelChoice) => void;
  isLoading: boolean;
  onHighlightSelect?: (text: string, pageNumber: number) => void;
  highlightText?: string | null;
  highlightPageNumber?: number | null;
}

export function MathContent({
  pages,
  onPageChange,
  scrollToPage,
  containerRef,
  scrollKey,
  onGenerateFromSelection,
  selectedModel,
  onModelChange,
  isLoading,
  onHighlightSelect,
  highlightText,
  highlightPageNumber,
}: MathContentProps) {
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const internalContainerRef = useRef<HTMLDivElement>(null);
  const scrollRef = containerRef || internalContainerRef;
  const isScrollingProgrammatically = useRef(false);
  const hasRestoredScroll = useRef(false);
  const [copiedPage, setCopiedPage] = useState<number | null>(null);

  // Selection state
  const [selectedText, setSelectedText] = useState<string>('');
  const [selectionRect, setSelectionRect] = useState<DOMRect | null>(null);
  const [showFloatingButton, setShowFloatingButton] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedPageNumber, setSelectedPageNumber] = useState<number>(1);

  // Initialize refs array when pages change
  useEffect(() => {
    sectionRefs.current = new Array(pages.length).fill(null);
  }, [pages.length]);

  // Save scroll position to sessionStorage (debounced - saves after scrolling stops)
  useEffect(() => {
    // Wait for pages to be loaded to ensure container is available
    if (!scrollKey || pages.length === 0) return;
    const container = scrollRef.current;
    if (!container) return;

    // Track scroll position in a variable - container.scrollTop may be 0 during unmount
    const savedPosition = sessionStorage.getItem(`math-scroll-${scrollKey}`);
    let lastScrollTop = savedPosition !== null
      ? parseInt(savedPosition, 10)
      : container.scrollTop;

    let debounceTimeout: ReturnType<typeof setTimeout>;
    const saveScrollPosition = () => {
      lastScrollTop = container.scrollTop; // Track immediately on every scroll
      clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        sessionStorage.setItem(`math-scroll-${scrollKey}`, String(lastScrollTop));
      }, 150); // Save 150ms after scrolling stops
    };

    container.addEventListener('scroll', saveScrollPosition);
    return () => {
      container.removeEventListener('scroll', saveScrollPosition);
      clearTimeout(debounceTimeout);
      // Use tracked position instead of DOM (which may already be reset to 0)
      sessionStorage.setItem(`math-scroll-${scrollKey}`, String(lastScrollTop));
    };
  }, [scrollKey, pages.length]);

  // Restore scroll position from sessionStorage after content loads
  useEffect(() => {
    if (!scrollKey || pages.length === 0 || hasRestoredScroll.current) return;
    const container = scrollRef.current;
    if (!container) return;

    const savedPosition = sessionStorage.getItem(`math-scroll-${scrollKey}`);
    if (savedPosition) {
      requestAnimationFrame(() => {
        container.scrollTop = parseInt(savedPosition, 10);
        hasRestoredScroll.current = true;
      });
    }
  }, [scrollKey, pages.length, scrollRef]);

  // Handle scroll to detect current page section
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || pages.length === 0 || !onPageChange) return;

    const handleScroll = () => {
      if (isScrollingProgrammatically.current) return;

      const containerRect = container.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height / 2;

      for (let i = 0; i < sectionRefs.current.length; i++) {
        const sectionEl = sectionRefs.current[i];
        if (sectionEl) {
          const rect = sectionEl.getBoundingClientRect();
          if (rect.top <= containerCenter && rect.bottom >= containerCenter) {
            onPageChange(i + 1);
            break;
          }
        }
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [pages.length, onPageChange, scrollRef]);

  // Scroll to section when scrollToPage changes or when pages load
  useEffect(() => {
    if (!scrollToPage || scrollToPage <= 0 || pages.length === 0 || !sectionRefs.current[scrollToPage - 1]) return;

    // Only skip if there's a saved position AND we haven't restored yet (initial load only)
    if (scrollKey && !hasRestoredScroll.current && sessionStorage.getItem(`math-scroll-${scrollKey}`)) return;

    isScrollingProgrammatically.current = true;
    sectionRefs.current[scrollToPage - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      isScrollingProgrammatically.current = false;
    }, 300);
  }, [scrollToPage, pages.length, scrollKey]);

  const copyToClipboard = async (text: string, pageNumber: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPage(pageNumber);
      setTimeout(() => setCopiedPage(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const copyAllPages = async () => {
    const allContent = pages.map(p => p.markdown).join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(allContent);
      setCopiedPage(-1); // -1 indicates "all"
      setTimeout(() => setCopiedPage(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Handle text selection
  const handleTextSelection = () => {
    const selection = window.getSelection();
    console.log('Selection detected:', selection?.toString().length, 'characters');

    if (!selection || selection.toString().trim().length < 3) {
      setShowFloatingButton(false);
      return;
    }

    const text = selection.toString().trim();
    const range = selection.getRangeAt(0);

    // Check if selection is within a <pre> element
    const preElement = range.commonAncestorContainer.parentElement?.closest('pre');
    console.log('Is in <pre> element:', !!preElement);

    if (!preElement) {
      setShowFloatingButton(false);
      return;
    }

    // Find which page this selection belongs to
    const pageElement = preElement.closest('[data-page]');
    const pageNum = pageElement ? parseInt(pageElement.getAttribute('data-page') || '1', 10) : 1;

    // Notify parent about the selection for highlight sync
    if (onHighlightSelect) {
      onHighlightSelect(text, pageNum);
    }

    // Only show floating button for longer selections (flashcard generation)
    console.log('Text length:', text.length, 'Show button:', text.length >= 10);
    if (text.length >= 10) {
      const rect = range.getBoundingClientRect();
      console.log('Button position:', { top: rect.bottom, left: rect.left });
      setSelectedText(text);
      setSelectionRect(rect);
      setSelectedPageNumber(pageNum);
      setShowFloatingButton(true);
    } else {
      setShowFloatingButton(false);
    }
  };

  // Handle card generation from selection
  const handleGenerateCards = async (text: string, instructions?: string) => {
    if (onGenerateFromSelection) {
      await onGenerateFromSelection(text, instructions, selectedPageNumber);
      setShowModal(false);
      setShowFloatingButton(false);
    }
  };

  // Compute highlighted markdown content
  const highlightedPages: HighlightedPage[] = useMemo(() => {
    if (!highlightText || !highlightPageNumber) {
      return pages.map((p): HighlightedPage => ({ ...p, highlightedMarkdown: null }));
    }

    return pages.map((page): HighlightedPage => {
      if (page.pageNumber !== highlightPageNumber) {
        return { ...page, highlightedMarkdown: null };
      }

      const normalizedSearch = highlightText.toLowerCase().replace(/\s+/g, ' ').trim();
      const normalizedMarkdown = page.markdown.toLowerCase().replace(/\s+/g, ' ');
      const matchIndex = normalizedMarkdown.indexOf(normalizedSearch);

      if (matchIndex === -1) {
        return { ...page, highlightedMarkdown: null };
      }

      // Map normalized index back to original string
      let originalIndex = 0;
      let normalizedCount = 0;
      let inWhitespace = false;

      for (let i = 0; i < page.markdown.length && normalizedCount < matchIndex; i++) {
        const char = page.markdown[i];
        if (/\s/.test(char)) {
          if (!inWhitespace) {
            normalizedCount++;
            inWhitespace = true;
          }
        } else {
          normalizedCount++;
          inWhitespace = false;
        }
        originalIndex = i + 1;
      }

      // Find end of match in original string
      let endIndex = originalIndex;
      normalizedCount = 0;
      inWhitespace = false;

      for (let i = originalIndex; i < page.markdown.length && normalizedCount < normalizedSearch.length; i++) {
        const char = page.markdown[i];
        if (/\s/.test(char)) {
          if (!inWhitespace) {
            normalizedCount++;
            inWhitespace = true;
          }
        } else {
          normalizedCount++;
          inWhitespace = false;
        }
        endIndex = i + 1;
      }

      return {
        ...page,
        highlightedMarkdown: {
          before: page.markdown.slice(0, originalIndex),
          match: page.markdown.slice(originalIndex, endIndex),
          after: page.markdown.slice(endIndex),
        },
      };
    });
  }, [pages, highlightText, highlightPageNumber]);

  // Scroll to highlighted section
  useEffect(() => {
    if (!highlightText || !highlightPageNumber) return;

    const pageIndex = highlightPageNumber - 1;
    if (pageIndex < 0 || pageIndex >= sectionRefs.current.length) return;

    const sectionEl = sectionRefs.current[pageIndex];
    if (sectionEl) {
      sectionEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightText, highlightPageNumber]);

  if (pages.length === 0) {
    return (
      <div className="flex items-center justify-center h-full bg-white text-gray-500">
        Process a PDF to see extracted markdown
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-2 bg-gray-200 border-b flex items-center justify-between">
        <div>
          <span className="text-sm font-medium">Markdown Output</span>
          <span className="ml-2 text-sm text-gray-600">
            ({pages.length} pages)
          </span>
        </div>
        <button
          onClick={copyAllPages}
          className="px-3 py-1 text-sm bg-white hover:bg-gray-50 border rounded flex items-center gap-1"
        >
          {copiedPage === -1 ? (
            <>
              <CheckIcon /> Copied!
            </>
          ) : (
            <>
              <CopyIcon /> Copy All
            </>
          )}
        </button>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto bg-gray-50 p-4 scroll-panel relative"
        onMouseUp={handleTextSelection}
      >
        {highlightedPages.map((page, index) => (
          <div
            key={page.pageNumber}
            ref={(el) => { sectionRefs.current[index] = el; }}
            className="mb-6 last:mb-0"
            data-page={page.pageNumber}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-500 font-medium">
                Page {page.pageNumber}
              </span>
              <button
                onClick={() => copyToClipboard(page.markdown, page.pageNumber)}
                className="px-2 py-0.5 text-xs bg-white hover:bg-gray-100 border rounded flex items-center gap-1"
              >
                {copiedPage === page.pageNumber ? (
                  <>
                    <CheckIcon /> Copied!
                  </>
                ) : (
                  <>
                    <CopyIcon /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="bg-white border rounded-lg p-4 text-sm whitespace-pre-wrap font-mono leading-relaxed overflow-x-auto">
              {page.highlightedMarkdown ? (
                <>
                  {page.highlightedMarkdown.before}
                  <mark className="bg-yellow-200 rounded px-0.5">{page.highlightedMarkdown.match}</mark>
                  {page.highlightedMarkdown.after}
                </>
              ) : (
                page.markdown
              )}
            </pre>
          </div>
        ))}

        {/* Floating "Make Cards" button */}
        {showFloatingButton && selectionRect && !isLoading && (
          <button
            onClick={() => {
              console.log('Make Cards button clicked!');
              setShowModal(true);
            }}
            className="absolute z-50 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow-lg flex items-center gap-2 cursor-pointer"
            style={{
              top: `${selectionRect.bottom - scrollRef.current!.getBoundingClientRect().top + 8}px`,
              left: `${selectionRect.left - scrollRef.current!.getBoundingClientRect().left}px`,
            }}
          >
            <SparklesIcon />
            Make Cards
          </button>
        )}
        {/* Debug indicator */}
        {showFloatingButton && (
          <div className="absolute top-2 right-2 bg-green-500 text-white text-xs px-2 py-1 rounded z-50">
            Button should be visible!
          </div>
        )}
      </div>

      {/* Selection Card Modal */}
      {onGenerateFromSelection && (
        <SelectionCardModal
          selectedText={selectedText}
          pageNumber={selectedPageNumber}
          isOpen={showModal}
          onClose={() => {
            setShowModal(false);
            setShowFloatingButton(false);
          }}
          onGenerate={handleGenerateCards}
          selectedModel={selectedModel}
          onModelChange={onModelChange}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

function SparklesIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="w-3.5 h-3.5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}
