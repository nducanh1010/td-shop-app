import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateObject, LanguageModel, streamText, ToolSet } from 'ai';
import {
  LlmChatParams,
  LlmGenerateDraftParams,
  LlmProviderPort,
  ProductDirectionOutput,
  ProductDirectionOutputSchema,
} from './llm-provider.port';

@Injectable()
export class GeminiLlmProvider implements LlmProviderPort {
  constructor(private readonly configService: ConfigService) {}

  private getModel(): LanguageModel {
    const provider = (
      this.configService.get<string>('AI_PROVIDER') || 'gemini'
    ).toLowerCase();

    if (provider === 'omniroute') {
      const baseURL =
        this.configService.get<string>('OMNIROUTE_BASE_URL') ||
        'http://localhost:20128/v1';
      const apiKey =
        this.configService.get<string>('OMNIROUTE_API_KEY') || 'omniroute';
      const modelName =
        this.configService.get<string>('OMNIROUTE_MODEL') ||
        'gemini-2.5-flash';
      const openai = createOpenAI({ baseURL, apiKey });
      return openai.chat(modelName);
    }

    const apiKey =
      this.configService.get<string>('GEMINI_API_KEY') ||
      this.configService.get<string>('GOOGLE_GENERATIVE_AI_API_KEY');
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'GEMINI_API_KEY is not configured in .env (or set AI_PROVIDER=omniroute)',
      );
    }
    const modelName =
      this.configService.get<string>('GEMINI_MODEL') || 'gemini-2.5-flash';
    const google = createGoogleGenerativeAI({ apiKey });
    return google(modelName);
  }

  async generateProductDraft(
    params: LlmGenerateDraftParams,
  ): Promise<ProductDirectionOutput> {
    const model = this.getModel();

    const contentParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; image: string }
    > = [{ type: 'text', text: params.userPrompt }];

    for (const img of params.imageDataUrls ?? []) {
      contentParts.push({ type: 'image', image: img });
    }

    const result = await generateObject({
      model,
      schema: ProductDirectionOutputSchema,
      system: params.systemPrompt,
      messages: [
        {
          role: 'user',
          content: contentParts,
        },
      ],
    });

    return result.object;
  }

  async streamChat(params: LlmChatParams): Promise<ReadableStream<Uint8Array>> {
    const model = this.getModel();
    const result = streamText({
      model,
      system: params.systemPrompt,
      messages: params.messages,
      tools: params.tools as ToolSet | undefined,
    });

    const response = result.toTextStreamResponse();
    if (!response.body) {
      throw new ServiceUnavailableException('Empty stream from LLM provider');
    }
    return response.body;
  }
}
