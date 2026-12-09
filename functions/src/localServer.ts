import 'dotenv/config';
import { createApp } from './app';

const port = Number(process.env.PORT || 5001);
const app = createApp();

app.listen(port, () => {
  const aiStatus = process.env.GEMINI_API_KEY?.trim()
    ? `Gemini (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`
    : 'Rule-based fallback (set GEMINI_API_KEY in functions/.env for live Gemini)';
  console.log(`[ResQFlow Server] Listening on http://127.0.0.1:${port}`);
  console.log(`[ResQFlow Server] AI Engine: ${aiStatus}`);
});
