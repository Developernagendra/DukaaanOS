import type { IAiProvider, AiGenerateRequest, AiGenerateResponse } from './types.js';

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Supports OpenAI as well as any OpenAI-compatible provider (Groq, OpenRouter, Together, etc.)
 * using backend-only environment variables: AI_API_KEY, AI_BASE_URL, AI_MODEL.
 */
export class OpenAiCompatibleProvider implements IAiProvider {
  readonly id = 'openai_compatible';
  readonly displayName = 'OpenAI-Compatible LLM';

  private getApiKey(): string | undefined {
    return (process.env.AI_API_KEY || process.env.OPENAI_API_KEY)?.trim() || undefined;
  }

  private getBaseUrl(): string {
    return (process.env.AI_BASE_URL || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
  }

  getModelName(): string {
    return (process.env.AI_MODEL || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generate(req: AiGenerateRequest): Promise<AiGenerateResponse> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('AI API key is not configured on the server.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const model = this.getModelName();
      const response = await fetch(`${this.getBaseUrl()}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: req.messages,
          max_tokens: Math.min(req.maxTokens || 700, 1200),
          temperature: req.temperature ?? 0.2,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`AI provider returned HTTP ${response.status}.`);
      }

      const data = (await response.json()) as any;
      const text = String(data?.choices?.[0]?.message?.content || '').trim();
      if (!text) {
        throw new Error('AI provider returned an empty response.');
      }

      return {
        text,
        provider: this.id,
        model,
        usage: {
          promptTokens: data?.usage?.prompt_tokens,
          completionTokens: data?.usage?.completion_tokens,
          totalTokens: data?.usage?.total_tokens,
        },
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw new Error('AI provider request timed out.');
      }
      throw new Error(err?.message || 'Failed to reach AI provider.');
    } finally {
      clearTimeout(timer);
    }
  }
}
