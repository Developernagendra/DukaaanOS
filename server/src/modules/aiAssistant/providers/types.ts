export interface AiGenerateMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiGenerateRequest {
  messages: AiGenerateMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface AiGenerateResponse {
  text: string;
  provider: string;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

export interface IAiProvider {
  readonly id: string;
  readonly displayName: string;
  isConfigured(): boolean;
  getModelName(): string;
  generate(req: AiGenerateRequest): Promise<AiGenerateResponse>;
}
