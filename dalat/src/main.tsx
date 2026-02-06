import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Reshaped } from 'reshaped';
import { MathJaxContext } from 'better-react-mathjax';
import 'reshaped/themes/reshaped/theme.css';
import './index.css';
import { Home } from './pages/Home.tsx';
import { PdfViewerPage } from './pages/PdfViewer.tsx';
import { PromptEditor } from './pages/PromptEditor.tsx';

const mathJaxConfig = {
  loader: { load: ['[tex]/ams'] },
  tex: {
    packages: { '[+]': ['ams'] },
    inlineMath: [
      ['$', '$'],
      ['\\(', '\\)'],
    ],
    displayMath: [
      ['$$', '$$'],
      ['\\[', '\\]'],
    ],
  },
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Reshaped theme="reshaped">
      <MathJaxContext config={mathJaxConfig}>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/pdf/:pdfHash" element={<PdfViewerPage />} />
            <Route path="/prompt-settings" element={<PromptEditor />} />
          </Routes>
        </BrowserRouter>
      </MathJaxContext>
    </Reshaped>
  </StrictMode>
);
