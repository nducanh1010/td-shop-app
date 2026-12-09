import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { tool } from 'ai';
import { Repository } from 'typeorm';
import { z } from 'zod';
import { ChannelTaxonomyCache } from 'src/channels/entities/channel-taxonomy-cache.entity';
import { Product } from 'src/products/entities/product.entity';
import { AgentChatDto, GenerateDraftDto } from './dto/ai-agent.dto';
import {
  LinkIngestionResult,
  LinkIngestionService,
} from './link-ingestion.service';
import {
  LLM_PROVIDER_PORT,
  LlmProviderPort,
  ProductDirectionOutput,
} from './llm-provider.port';
import { SkillLoaderService } from './skill-loader.service';

@Injectable()
export class AiAgentService {
  constructor(
    private readonly skillLoader: SkillLoaderService,
    private readonly linkIngestion: LinkIngestionService,
    @Inject(LLM_PROVIDER_PORT)
    private readonly llmProvider: LlmProviderPort,
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ChannelTaxonomyCache)
    private readonly taxonomyRepo: Repository<ChannelTaxonomyCache>,
  ) {}

  listSkills() {
    return this.skillLoader.listSkills().map((s) => ({
      name: s.name,
      description: s.description,
    }));
  }

  async ingestLink(url: string): Promise<LinkIngestionResult> {
    return this.linkIngestion.ingestUrl(url);
  }

  async generateDraft(dto: GenerateDraftDto): Promise<{
    skill: string;
    skillsApplied?: string[];
    linkResults: LinkIngestionResult[];
    output: ProductDirectionOutput;
    videoScript?: Record<string, unknown> | null;
    savedToProductId: number | null;
  }> {
    const skillName = dto.skillName || 'product-direction';
    const skill = this.skillLoader.loadSkill(skillName);

    const linkResults: LinkIngestionResult[] = [];
    for (const url of dto.urls ?? []) {
      linkResults.push(await this.linkIngestion.ingestUrl(url));
    }

    const linkContextText =
      linkResults.length > 0
        ? `\n\nLink Ingestion Results:\n${JSON.stringify(linkResults, null, 2)}`
        : '';

    const output = await this.llmProvider.generateProductDraft({
      systemPrompt: `${skill.instructions}\n\nAlways respond in Vietnamese matching the structured schema.`,
      userPrompt: `${dto.prompt}${linkContextText}`,
      imageDataUrls: dto.images,
    });

    let savedToProductId: number | null = null;
    if (dto.productId) {
      const product = await this.productRepo.findOne({
        where: { id: dto.productId },
      });
      if (!product) {
        throw new NotFoundException(`Product #${dto.productId} not found`);
      }
      product.productContext = output.productContext;
      await this.productRepo.save(product);
      savedToProductId = product.id;
    }

    const videoScript = dto.enableVideo
      ? {
          aspectRatio: '9:16',
          hook: `Bạn đã thử ${output.productDraft.name} chưa?`,
          scenes: [
            {
              index: 1,
              durationSec: 3,
              text:
                output.productContext.usp[0] ||
                `Giới thiệu ${output.productDraft.name}`,
            },
            {
              index: 2,
              durationSec: 6,
              text: output.productDraft.description,
            },
            {
              index: 3,
              durationSec: 3,
              text: `Đặt mua ${output.productDraft.name} ngay hôm nay!`,
            },
          ],
        }
      : null;

    return {
      skill: skill.name,
      skillsApplied: dto.skills ?? [skill.name],
      linkResults,
      output,
      videoScript,
      savedToProductId,
    };
  }

  buildAgentTools(productId?: number) {
    return {
      fetch_public_url: tool({
        description:
          'Fetch metadata (title, description, og:image) from a public product or brand URL.',
        inputSchema: z.object({ url: z.string() }),
        execute: async ({ url }) => this.linkIngestion.ingestUrl(url),
      }),
      fetch_own_channel_item: tool({
        description:
          'Fetch product details via connected Shopee/TikTok Seller SDK if the URL belongs to an own shop.',
        inputSchema: z.object({ url: z.string() }),
        execute: async ({ url }) => this.linkIngestion.ingestUrl(url),
      }),
      lookup_channel_taxonomy: tool({
        description:
          'Search cached Shopee/TikTok leaf categories and mandatory attributes in channel_taxonomy_cache.',
        inputSchema: z.object({
          keyword: z.string(),
        }),
        execute: async ({ keyword }) => {
          const all = await this.taxonomyRepo.find({ take: 100 });
          const lower = keyword.toLowerCase();
          return all
            .filter((item) => item.name.toLowerCase().includes(lower))
            .slice(0, 15);
        },
      }),
      save_product_context: tool({
        description:
          'Persist structured ProductContext (targetAudience, usp, tone, summaryMarkdown) onto the canonical product.',
        inputSchema: z.object({
          targetAudience: z.string(),
          usp: z.array(z.string()),
          tone: z.string(),
          summaryMarkdown: z.string(),
        }),
        execute: async (ctx) => {
          if (!productId) {
            return { saved: false, reason: 'No productId attached to session' };
          }
          const product = await this.productRepo.findOne({
            where: { id: productId },
          });
          if (!product) {
            return { saved: false, reason: `Product #${productId} not found` };
          }
          product.productContext = ctx;
          await this.productRepo.save(product);
          return { saved: true, productId };
        },
      }),
    };
  }

  async streamChat(dto: AgentChatDto): Promise<ReadableStream<Uint8Array>> {
    const skill = this.skillLoader.loadSkill(
      dto.skillName || 'product-direction',
    );
    const tools = this.buildAgentTools(dto.productId);

    return this.llmProvider.streamChat({
      systemPrompt: `${skill.instructions}\n\nRespond concisely in Vietnamese. Ask 2-3 short clarifying questions if key selling points or variants are unclear, then summarize ProductContext.`,
      messages: dto.messages,
      tools,
    });
  }
}
