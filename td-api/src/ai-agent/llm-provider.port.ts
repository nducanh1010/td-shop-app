import { z } from 'zod';

export const ProductDirectionOutputSchema = z.object({
  productContext: z.object({
    targetAudience: z.string(),
    usp: z.array(z.string()),
    tone: z.string(),
    summaryMarkdown: z.string(),
    suggestedCategoryKeyword: z.string(),
  }),
  productDraft: z.object({
    name: z.string(),
    brandName: z.string().optional(),
    description: z.string(),
    weightKg: z.number().min(0.05),
    lengthCm: z.number().int().min(1),
    widthCm: z.number().int().min(1),
    heightCm: z.number().int().min(1),
    variants: z
      .array(
        z.object({
          sku: z.string(),
          title: z.string(),
          price: z.number().min(0),
          stock: z.number().int().min(0),
        }),
      )
      .min(1),
  }),
  clarifyingQuestions: z.array(z.string()).optional(),
});

export type ProductDirectionOutput = z.infer<
  typeof ProductDirectionOutputSchema
>;

export interface LlmGenerateDraftParams {
  systemPrompt: string;
  userPrompt: string;
  imageDataUrls?: string[];
}

export interface LlmChatParams {
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  tools?: Record<string, unknown>;
}

export interface LlmProviderPort {
  generateProductDraft(
    params: LlmGenerateDraftParams,
  ): Promise<ProductDirectionOutput>;

  streamChat(params: LlmChatParams): Promise<ReadableStream<Uint8Array>>;
}

export const LLM_PROVIDER_PORT = Symbol('LLM_PROVIDER_PORT');
