import type { IAiProvider, AiGenerateRequest, AiGenerateResponse } from './types.js';

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Native Google Gemini REST provider using backend-only GEMINI_API_KEY and GEMINI_MODEL.
 */
export class GeminiProvider implements IAiProvider {
  readonly id = 'gemini';
  readonly displayName = 'Google Gemini';

  private getApiKey(): string | undefined {
    return process.env.GEMINI_API_KEY?.trim() || undefined;
  }

  getModelName(): string {
    return (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(req: AiGenerateRequest): Promise<AiGenerateResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured on the server.');
    }

    const systemParts = req.messages
      .filter((m) => m.role === 'system')
      .map((m) => ({ text: m.content }));

    const contents = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const model = this.getModelName();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(systemParts.length > 0 ? { systemInstruction: { parts: systemParts } } : {}),
          contents,
          generationConfig: {
            maxOutputTokens: Math.min(req.maxTokens || 700, 1200),
            temperature: req.temperature ?? 0.2,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned HTTP ${response.status}.`);
      }

      const data = (await response.json()) as any;
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p: any) => p?.text || '')
        .join('')
        .trim();

      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }

      return {
        text,
        provider: this.id,
        model,
        usage: {
          promptTokens: data?.usageMetadata?.promptTokenCount,
          completionTokens: data?.usageMetadata?.candidatesTokenCount,
          totalTokens: data?.usageMetadata?.totalTokenCount,
        },
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('Gemini API request timed out.');
      }
      throw new Error(err?.message || 'Failed to reach Gemini API.');
    } finally {
      clearTimeout(timer);
    }
  }
}
