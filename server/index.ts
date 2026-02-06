import express from 'express';
import cors from 'cors';
import { ocrRouter } from './routes/ocr';
import { flashcardsRouter } from './routes/flashcards';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increased limit for large PDF contexts

app.use('/api', ocrRouter);
app.use('/api', flashcardsRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
