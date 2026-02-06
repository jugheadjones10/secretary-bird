import { useState, useCallback, useRef, useEffect } from 'react';

type ScrollSource = 'pdf' | 'mathjax' | null;

export function useSyncScroll(initialPage?: number) {
  const [currentPage, setCurrentPage] = useState(initialPage || 1);
  const [pdfScrollToPage, setPdfScrollToPage] = useState<number | undefined>();
  const [mathScrollToPage, setMathScrollToPage] = useState<number | undefined>();
  const lastScrollSource = useRef<ScrollSource>(null);
  const initialScrollDone = useRef(false);

  // Set initial scroll position when initialPage is provided
  useEffect(() => {
    if (initialPage && initialPage > 1 && !initialScrollDone.current) {
      initialScrollDone.current = true;
      setPdfScrollToPage(initialPage);
      setMathScrollToPage(initialPage);
    }
  }, [initialPage]);

  const handlePdfPageChange = useCallback((pageNumber: number) => {
    if (lastScrollSource.current === 'mathjax') {
      lastScrollSource.current = null;
      return;
    }
    lastScrollSource.current = 'pdf';
    setCurrentPage(pageNumber);
    setMathScrollToPage(pageNumber);
  }, []);

  const handleMathPageChange = useCallback((pageNumber: number) => {
    if (lastScrollSource.current === 'pdf') {
      lastScrollSource.current = null;
      return;
    }
    lastScrollSource.current = 'mathjax';
    setCurrentPage(pageNumber);
    setPdfScrollToPage(pageNumber);
  }, []);

  return {
    currentPage,
    pdfScrollToPage,
    mathScrollToPage,
    handlePdfPageChange,
    handleMathPageChange,
  };
}
