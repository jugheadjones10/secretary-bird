import { diff_match_patch } from 'diff-match-patch';

const dmp = new diff_match_patch();

// Adjust match threshold (0.0 = exact, 1.0 = very loose)
dmp.Match_Threshold = 0.4;
// Adjust match distance (higher = more tolerant of distance from expected location)
dmp.Match_Distance = 1000;

export interface FuzzyMatchResult {
  index: number;
  text: string;
  confidence: number;
}

/**
 * Find approximate location of needle in haystack using bitap algorithm.
 * Returns the index where the match starts, or -1 if no match found.
 */
export function findFuzzyMatch(
  needle: string,
  haystack: string,
  startPosition: number = 0
): FuzzyMatchResult | null {
  if (!needle || !haystack) return null;

  // Normalize whitespace for better matching
  const normalizedNeedle = normalizeText(needle);
  const normalizedHaystack = normalizeText(haystack);

  if (normalizedNeedle.length === 0) return null;

  // diff-match-patch has a limit on pattern length (typically 32 chars for bitap)
  // For longer strings, we need to chunk and find the best match
  const maxPatternLength = 32;

  if (normalizedNeedle.length <= maxPatternLength) {
    const index = dmp.match_main(normalizedHaystack, normalizedNeedle, startPosition);
    if (index === -1) return null;

    // Calculate confidence based on edit distance
    const matchedText = normalizedHaystack.slice(index, index + normalizedNeedle.length);
    const confidence = calculateConfidence(normalizedNeedle, matchedText);

    return { index, text: matchedText, confidence };
  }

  // For longer patterns, use sliding window approach
  const patternChunk = normalizedNeedle.slice(0, maxPatternLength);
  const index = dmp.match_main(normalizedHaystack, patternChunk, startPosition);

  if (index === -1) return null;

  // Verify the full match
  const potentialMatch = normalizedHaystack.slice(index, index + normalizedNeedle.length);
  const confidence = calculateConfidence(normalizedNeedle, potentialMatch);

  // Only return if confidence is above threshold
  if (confidence < 0.5) return null;

  return { index, text: potentialMatch, confidence };
}

/**
 * Find all matches of needle in haystack
 */
export function findAllFuzzyMatches(
  needle: string,
  haystack: string,
  maxResults: number = 5
): FuzzyMatchResult[] {
  const results: FuzzyMatchResult[] = [];
  let searchStart = 0;

  while (results.length < maxResults) {
    const match = findFuzzyMatch(needle, haystack, searchStart);
    if (!match || match.index === -1) break;

    results.push(match);
    searchStart = match.index + Math.max(1, needle.length);
  }

  return results;
}

/**
 * Normalize text for better matching
 */
function normalizeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')  // Normalize whitespace
    .trim()
    .toLowerCase();
}

/**
 * Calculate confidence score based on Levenshtein distance
 */
function calculateConfidence(expected: string, actual: string): number {
  if (!expected || !actual) return 0;

  const diffs = dmp.diff_main(expected, actual);
  const levenshtein = dmp.diff_levenshtein(diffs);
  const maxLength = Math.max(expected.length, actual.length);

  return 1 - (levenshtein / maxLength);
}

/**
 * Find the best matching page for a given text selection
 */
export function findBestMatchingPage(
  selectedText: string,
  pages: { pageNumber: number; markdown: string }[]
): { pageNumber: number; match: FuzzyMatchResult } | null {
  let bestMatch: { pageNumber: number; match: FuzzyMatchResult } | null = null;

  for (const page of pages) {
    const match = findFuzzyMatch(selectedText, page.markdown);
    if (match && (!bestMatch || match.confidence > bestMatch.match.confidence)) {
      bestMatch = { pageNumber: page.pageNumber, match };
    }
  }

  return bestMatch;
}
