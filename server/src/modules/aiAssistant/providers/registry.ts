import { GeminiProvider } from './gemini.provider.js';
import { OpenAiCompatibleProvider } from './openaiCompatible.provider.js';
import type { IAiProvider } from './types.js';

const gemini = new GeminiProvider();
const openAiCompatible = new OpenAiCompatibleProvider();

export function getActiveAiProvider(): IAiProvider | null {
  const preferred = (process.env.AI_PROVIDER || '').trim().toLowerCase();

  if (preferred === 'gemini') {
    return gemini.isConfigured() ? gemini : null;
  }
  if (preferred === 'openai' || preferred === 'openai_compatible') {
    return openAiCompatible.isConfigured() ? openAiCompatible : null;
  }

  // Auto-detect configured backend provider
  if (gemini.isConfigured()) return gemini;
  if (openAiCompatible.isConfigured()) return openAiCompatible;
  return null;
}

export function getAiProviderStatus() {
  const active = getActiveAiProvider();
  return {
    available: Boolean(active),
    provider: active ? active.id : null,
    displayName: active ? active.displayName : 'Verified Local Analytics Engine',
    model: active ? active.getModelName() : null,
    message: active
      ? null
      : 'External AI provider API key is not configured. Answers are generated directly from verified shop database calculations.',
  };
}
