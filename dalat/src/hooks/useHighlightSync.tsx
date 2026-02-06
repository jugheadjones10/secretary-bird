import { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { findFuzzyMatch, findBestMatchingPage, type FuzzyMatchResult } from '../utils/fuzzyMatch';

export interface HighlightInfo {
  text: string;
  pageNumber: number;
  source: 'pdf' | 'markdown';
  matchResult?: FuzzyMatchResult;
}

interface HighlightSyncContextValue {
  highlight: HighlightInfo | null;
  highlightFromPdf: (text: string, pageNumber: number) => void;
  highlightFromMarkdown: (text: string, pageNumber: number) => void;
  clearHighlight: () => void;
  findMatchInMarkdown: (text: string, pages: { pageNumber: number; markdown: string }[]) => { pageNumber: number; match: FuzzyMatchResult } | null;
  findMatchInText: (needle: string, haystack: string) => FuzzyMatchResult | null;
}

const HighlightSyncContext = createContext<HighlightSyncContextValue | null>(null);

interface HighlightSyncProviderProps {
  children: ReactNode;
}

export function HighlightSyncProvider({ children }: HighlightSyncProviderProps) {
  const [highlight, setHighlight] = useState<HighlightInfo | null>(null);

  const highlightFromPdf = useCallback((text: string, pageNumber: number) => {
    if (!text.trim()) {
      setHighlight(null);
      return;
    }
    setHighlight({
      text: text.trim(),
      pageNumber,
      source: 'pdf',
    });
  }, []);

  const highlightFromMarkdown = useCallback((text: string, pageNumber: number) => {
    if (!text.trim()) {
      setHighlight(null);
      return;
    }
    setHighlight({
      text: text.trim(),
      pageNumber,
      source: 'markdown',
    });
  }, []);

  const clearHighlight = useCallback(() => {
    setHighlight(null);
  }, []);

  const findMatchInMarkdown = useCallback(
    (text: string, pages: { pageNumber: number; markdown: string }[]) => {
      return findBestMatchingPage(text, pages);
    },
    []
  );

  const findMatchInText = useCallback((needle: string, haystack: string) => {
    return findFuzzyMatch(needle, haystack);
  }, []);

  return (
    <HighlightSyncContext.Provider
      value={{
        highlight,
        highlightFromPdf,
        highlightFromMarkdown,
        clearHighlight,
        findMatchInMarkdown,
        findMatchInText,
      }}
    >
      {children}
    </HighlightSyncContext.Provider>
  );
}

export function useHighlightSync() {
  const context = useContext(HighlightSyncContext);
  if (!context) {
    throw new Error('useHighlightSync must be used within a HighlightSyncProvider');
  }
  return context;
}
