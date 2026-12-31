import mongoose, { Schema, Model } from 'mongoose';
import { uuidv4 } from '../config/database.js';

export type AiMessageRole = 'user' | 'assistant';
export type AiLanguage = 'en' | 'hi' | 'hinglish';

export interface IAiActionLink {
  label: string;
  to: string;
}

export interface IAiChatMessage {
  id: string;
  role: AiMessageRole;
  content: string;
  language?: AiLanguage;
  provider?: string;
  mode?: 'LLM_GROUNDED' | 'VERIFIED_ANALYTICS_FALLBACK' | 'GUARDRAIL_BLOCKED';
  dataPeriod?: string;
  actions?: IAiActionLink[];
  generatedAt?: Date;
  createdAt: Date;
}

export interface IAiConversation {
  _id: string;
  id: string;
  shopId: string;
  userId: string;
  title: string;
  language: AiLanguage;
  messages: IAiChatMessage[];
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AiActionLinkSchema = new Schema<IAiActionLink>(
  {
    label: { type: String, required: true, maxlength: 60 },
    to: { type: String, required: true, maxlength: 120 },
  },
  { _id: false }
);

const AiChatMessageSchema = new Schema<IAiChatMessage>(
  {
    id: { type: String, default: uuidv4 },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 12000 },
    language: { type: String, enum: ['en', 'hi', 'hinglish'], default: 'hinglish' },
    provider: { type: String, default: null },
    mode: {
      type: String,
      enum: ['LLM_GROUNDED', 'VERIFIED_ANALYTICS_FALLBACK', 'GUARDRAIL_BLOCKED'],
      default: null,
    },
    dataPeriod: { type: String, default: null },
    actions: { type: [AiActionLinkSchema], default: [] },
    generatedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const AiConversationSchema = new Schema<IAiConversation>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    userId: { type: String, required: true, ref: 'User', index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    language: { type: String, enum: ['en', 'hi', 'hinglish'], default: 'hinglish' },
    messages: { type: [AiChatMessageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

AiConversationSchema.index({ shopId: 1, userId: 1, lastMessageAt: -1 });

export const AiConversationModel: Model<IAiConversation> =
  mongoose.models.AiConversation ||
  mongoose.model<IAiConversation>('AiConversation', AiConversationSchema);

// ==========================================
// AI USAGE MONTHLY MODEL (Tenant-scoped metrics, NO transcripts)
// ==========================================
export interface IAiUsageMonthly {
  _id: string;
  id: string;
  shopId: string;
  monthKey: string;
  requestCount: number;
  llmRequestCount: number;
  fallbackRequestCount: number;
  blockedRequestCount: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AiUsageMonthlySchema = new Schema<IAiUsageMonthly>(
  {
    _id: { type: String, default: uuidv4 },
    shopId: { type: String, required: true, ref: 'Shop', index: true },
    monthKey: { type: String, required: true, index: true },
    requestCount: { type: Number, default: 0 },
    llmRequestCount: { type: Number, default: 0 },
    fallbackRequestCount: { type: Number, default: 0 },
    blockedRequestCount: { type: Number, default: 0 },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

AiUsageMonthlySchema.index({ shopId: 1, monthKey: 1 }, { unique: true });

export const AiUsageMonthlyModel: Model<IAiUsageMonthly> =
  mongoose.models.AiUsageMonthly ||
  mongoose.model<IAiUsageMonthly>('AiUsageMonthly', AiUsageMonthlySchema);
