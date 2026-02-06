import { useState, useRef, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  file: File | null;
  onPageChange?: (pageNumber: number) => void;
  scrollToPage?: number;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  scrollKey?: string; // Key for persisting scroll position (e.g., pdfHash)
  onTextSelect?: (text: string, pageNumber: number) => void;
  highlightText?: string | null;
  highlightPageNumber?: number | null;
}

export function PdfViewer({
  file,
  onPageChange,
  scrollToPage,
  containerRef,
  scrollKey,
  onTextSelect,
  highlightText,
  highlightPageNumber,
}: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [scale, setScale] = useState(() => {
    // Restore zoom level from sessionStorage
    const saved = sessionStorage.getItem('pdf-zoom');
    return saved !== null ? parseFloat(saved) : 1.0;
  });
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const internalContainerRef = useRef<HTMLDivElement>(null);
  const scrollRef = containerRef || internalContainerRef;
  const isScrollingProgrammatically = useRef(false);
  const hasRestoredScroll = useRef(false);
  const [currentVisiblePage, setCurrentVisiblePage] = useState(1);

  function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
    setNumPages(numPages);
    pageRefs.current = new Array(numPages).fill(null);
  }

  // Persist zoom level
  useEffect(() => {
    sessionStorage.setItem('pdf-zoom', String(scale));
  }, [scale]);

  // Save scroll position to sessionStorage (debounced - saves after scrolling stops)
  useEffect(() => {
    // Wait for numPages to ensure container is available (PDF must be loaded)
    if (!scrollKey || !numPages) return;
    const container = scrollRef.current;
    if (!container) return;

    // Track scroll position in a variable - container.scrollTop may be 0 during unmount
    const savedPosition = sessionStorage.getItem(`pdf-scroll-${scrollKey}`);
    let lastScrollTop = savedPosition !== null
      ? parseInt(savedPosition, 10)
      : container.scrollTop;

    let debounceTimeout: ReturnType<typeof setTimeout>;
    const saveScrollPosition = () => {
      lastScrollTop = container.scrollTop; // Track immediately on every scroll
      clearTimeout(debounceTimeout);
      debounceTimeout = setTimeout(() => {
        sessionStorage.setItem(`pdf-scroll-${scrollKey}`, String(lastScrollTop));
      }, 150); // Save 150ms after scrolling stops
    };

    container.addEventListener('scroll', saveScrollPosition);
    return () => {
      container.removeEventListener('scroll', saveScrollPosition);
      clearTimeout(debounceTimeout);
      // Use tracked position instead of DOM (which may already be reset to 0)
      sessionStorage.setItem(`pdf-scroll-${scrollKey}`, String(lastScrollTop));
    };
  }, [scrollKey, numPages]);

  // Restore scroll position from sessionStorage after PDF loads
  useEffect(() => {
    if (!scrollKey || !numPages || hasRestoredScroll.current) return;
    const container = scrollRef.current;
    if (!container) return;

    const savedPosition = sessionStorage.getItem(`pdf-scroll-${scrollKey}`);
    if (savedPosition) {
      // Small delay to ensure pages are rendered
      requestAnimationFrame(() => {
        container.scrollTop = parseInt(savedPosition, 10);
        hasRestoredScroll.current = true;
      });
    }
  }, [scrollKey, numPages, scrollRef]);

  // Handle scroll to detect current page
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !numPages || !onPageChange) return;

    const handleScroll = () => {
      if (isScrollingProgrammatically.current) return;

      const containerRect = container.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height / 2;

      for (let i = 0; i < pageRefs.current.length; i++) {
        const pageEl = pageRefs.current[i];
        if (pageEl) {
          const rect = pageEl.getBoundingClientRect();
          if (rect.top <= containerCenter && rect.bottom >= containerCenter) {
            onPageChange(i + 1);
            break;
          }
        }
      }
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [numPages, onPageChange, scrollRef]);

  // Scroll to page when scrollToPage changes or when PDF loads
  // Skip if we have a saved scroll position (either restored or waiting to restore)
  useEffect(() => {
    if (!scrollToPage || scrollToPage <= 0 || !numPages || !pageRefs.current[scrollToPage - 1]) return;

    // Skip if we already restored from sessionStorage
    if (hasRestoredScroll.current) return;

    // Skip if there's a saved position waiting to be restored
    if (scrollKey && sessionStorage.getItem(`pdf-scroll-${scrollKey}`)) return;

    isScrollingProgrammatically.current = true;
    pageRefs.current[scrollToPage - 1]?.scrollIntoView({ behavior: 'instant', block: 'start' });
    setTimeout(() => {
      isScrollingProgrammatically.current = false;
    }, 100);
  }, [scrollToPage, numPages, scrollKey]);

  // Track current visible page for selection reporting
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !numPages) return;

    const handleScroll = () => {
      const containerRect = container.getBoundingClientRect();
      const containerCenter = containerRect.top + containerRect.height / 2;

      for (let i = 0; i < pageRefs.current.length; i++) {
        const pageEl = pageRefs.current[i];
        if (pageEl) {
          const rect = pageEl.getBoundingClientRect();
          if (rect.top <= containerCenter && rect.bottom >= containerCenter) {
            setCurrentVisiblePage(i + 1);
            break;
          }
        }
      }
    };

    container.addEventListener('scroll', handleScroll);
    handleScroll(); // Initial check
    return () => container.removeEventListener('scroll', handleScroll);
  }, [numPages, scrollRef]);

  // Handle text selection in PDF
  useEffect(() => {
    if (!onTextSelect) return;

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const selectedText = selection.toString().trim();
      if (!selectedText) return;

      // Check if selection is within our PDF viewer
      const range = selection.getRangeAt(0);
      const container = scrollRef.current;
      if (!container || !container.contains(range.commonAncestorContainer)) return;

      // Find which page the selection is on
      let selectionPage = currentVisiblePage;
      const anchorNode = range.startContainer;
      if (anchorNode) {
        // Walk up to find the page container
        let node: Node | null = anchorNode;
        while (node && node !== container) {
          if (node instanceof HTMLElement && node.dataset.page) {
            selectionPage = parseInt(node.dataset.page, 10);
            break;
          }
          node = node.parentNode;
        }
      }

      onTextSelect(selectedText, selectionPage);
    };

    // Debounce selection change to avoid too many calls
    let debounceTimer: ReturnType<typeof setTimeout>;
    const debouncedHandler = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(handleSelectionChange, 150);
    };

    document.addEventListener('selectionchange', debouncedHandler);
    return () => {
      document.removeEventListener('selectionchange', debouncedHandler);
      clearTimeout(debounceTimer);
    };
  }, [onTextSelect, currentVisiblePage, scrollRef]);

  // Apply highlighting to PDF text layer
  useEffect(() => {
    if (!highlightText || !highlightPageNumber || !numPages) {
      // Clear any existing highlights
      const allHighlights = document.querySelectorAll('.pdf-highlight-mark');
      allHighlights.forEach(el => {
        el.classList.remove('pdf-highlight-mark');
        (el as HTMLElement).style.backgroundColor = '';
      });
      return;
    }

    const pageContainer = pageRefs.current[highlightPageNumber - 1];
    if (!pageContainer) return;

    const textLayer = pageContainer.querySelector('.react-pdf__Page__textContent');
    if (!textLayer) return;

    // Clear previous highlights
    const previousHighlights = document.querySelectorAll('.pdf-highlight-mark');
    previousHighlights.forEach(el => {
      el.classList.remove('pdf-highlight-mark');
      (el as HTMLElement).style.backgroundColor = '';
    });

    // Get all text spans in the text layer
    const textSpans = textLayer.querySelectorAll('span');
    const normalizedSearch = highlightText.toLowerCase().replace(/\s+/g, ' ').trim();

    // Build full text and track positions
    let fullText = '';
    const spanPositions: { span: Element; start: number; end: number }[] = [];

    textSpans.forEach((span) => {
      const text = span.textContent || '';
      const start = fullText.length;
      fullText += text;
      spanPositions.push({ span, start, end: fullText.length });
    });

    // Find match position
    const normalizedFullText = fullText.toLowerCase().replace(/\s+/g, ' ');
    const matchIndex = normalizedFullText.indexOf(normalizedSearch);

    if (matchIndex === -1) return;

    // Highlight spans that contain the match
    const matchEnd = matchIndex + normalizedSearch.length;
    spanPositions.forEach(({ span, start, end }) => {
      // Check if this span overlaps with the match
      const normalizedStart = fullText.slice(0, start).toLowerCase().replace(/\s+/g, ' ').length;
      const normalizedEnd = fullText.slice(0, end).toLowerCase().replace(/\s+/g, ' ').length;

      if (normalizedStart < matchEnd && normalizedEnd > matchIndex) {
        span.classList.add('pdf-highlight-mark');
        (span as HTMLElement).style.backgroundColor = 'rgba(255, 255, 0, 0.4)';
        (span as HTMLElement).style.borderRadius = '2px';
      }
    });

    // Scroll the first highlighted span into view
    const firstHighlight = pageContainer.querySelector('.pdf-highlight-mark');
    if (firstHighlight) {
      firstHighlight.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightText, highlightPageNumber, numPages]);

  if (!file) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100 text-gray-500">
        Upload a PDF to view
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 p-2 bg-gray-200 border-b">
        <button
          onClick={() => setScale((s) => Math.max(0.5, s - 0.1))}
          className="px-3 py-1 bg-white rounded border hover:bg-gray-50"
        >
          -
        </button>
        <span className="text-sm">{Math.round(scale * 100)}%</span>
        <button
          onClick={() => setScale((s) => Math.min(2, s + 0.1))}
          className="px-3 py-1 bg-white rounded border hover:bg-gray-50"
        >
          +
        </button>
        {numPages && (
          <span className="ml-auto text-sm text-gray-600">
            {numPages} pages
          </span>
        )}
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto bg-gray-300 p-4 scroll-panel"
      >
        <Document file={file} onLoadSuccess={onDocumentLoadSuccess}>
          {Array.from(new Array(numPages || 0), (_, index) => (
            <div
              key={`page_${index + 1}`}
              ref={(el) => { pageRefs.current[index] = el; }}
              className="mb-4"
              data-page={index + 1}
            >
              <Page
                pageNumber={index + 1}
                scale={scale}
                renderTextLayer={true}
                renderAnnotationLayer={true}
              />
            </div>
          ))}
        </Document>
      </div>
    </div>
  );
}
