import { MathJax } from 'better-react-mathjax';
import { useMemo, memo } from 'react';

interface MathJaxPreviewProps {
  content: string;
  className?: string;
}

/**
 * Renders markdown content with MathJax math notation
 * Supports:
 * - Inline math: $...$ or \(...\)
 * - Display math: $$...$$ or \[...\]
 * - Basic markdown: headers, bold, italic, line breaks
 */
export const MathJaxPreview = memo(function MathJaxPreview({ content, className = '' }: MathJaxPreviewProps) {
  // Convert basic markdown to HTML (but preserve LaTeX)
  const htmlContent = useMemo(() => {
    if (!content) return '';

    let html = content
      // Escape HTML entities (but preserve LaTeX)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      // Headers
      .replace(/^### (.*$)/gm, '<h3 class="text-base font-semibold mt-3 mb-1">$1</h3>')
      .replace(/^## (.*$)/gm, '<h2 class="text-lg font-semibold mt-4 mb-2">$1</h2>')
      .replace(/^# (.*$)/gm, '<h1 class="text-xl font-bold mt-4 mb-2">$1</h1>')
      // Bold
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      // Italic (but not inside LaTeX - simple heuristic)
      .replace(/(?<!\$)\*([^*]+)\*(?!\$)/g, '<em>$1</em>')
      // Code blocks
      .replace(/`([^`]+)`/g, '<code class="bg-gray-100 px-1 rounded text-sm">$1</code>')
      // Line breaks
      .replace(/\n\n/g, '</p><p class="mb-2">')
      .replace(/\n/g, '<br/>');

    return `<p class="mb-2">${html}</p>`;
  }, [content]);

  if (!content) {
    return <div className={`text-gray-400 italic ${className}`}>No content</div>;
  }

  return (
    <MathJax hideUntilTypeset="every">
      <div
        className={`math-preview ${className}`}
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </MathJax>
  );
});
