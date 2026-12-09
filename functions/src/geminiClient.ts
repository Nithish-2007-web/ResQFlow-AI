import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export interface GeminiAgentResult<T> {
  mode: 'gemini' | 'rule_based_fallback';
  modelName: string;
  data: T;
  fallbackReason?: string;
}

export async function runStructuredGemini<T>(options: {
  systemInstruction: string;
  prompt: string;
  schema: z.ZodType<T>;
  fallback: () => T;
}): Promise<GeminiAgentResult<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  if (!apiKey) {
    return {
      mode: 'rule_based_fallback',
      modelName: 'rule-based-engine',
      data: options.fallback(),
      fallbackReason: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: modelName,
      contents: options.prompt,
      config: {
        systemInstruction: options.systemInstruction,
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Empty response received from Gemini API.');
    }

    const parsedJson = JSON.parse(text);
    const validated = options.schema.parse(parsedJson);

    return {
      mode: 'gemini',
      modelName,
      data: validated,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini API error';
    return {
      mode: 'rule_based_fallback',
      modelName: `${modelName} (fallback)`,
      data: options.fallback(),
      fallbackReason: message,
    };
  }
}
