import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelsModule } from 'src/channels/channels.module';
import { CHANNEL_SYNC_PORT } from 'src/channels/channel-sync.port';
import { DefaultChannelSyncAdapter } from 'src/channels/default-channel-sync.adapter';
import { ChannelAccount } from 'src/channels/entities/channel-account.entity';
import { ChannelTaxonomyCache } from 'src/channels/entities/channel-taxonomy-cache.entity';
import { Product } from 'src/products/entities/product.entity';
import { AiAgentController } from './ai-agent.controller';
import { AiAgentService } from './ai-agent.service';
import { AiRecipesController } from './ai-recipes.controller';
import { AiRecipesService } from './ai-recipes.service';
import { AiRecipe } from './entities/ai-recipe.entity';
import { GeminiLlmProvider } from './gemini-llm.provider';
import { LinkIngestionService } from './link-ingestion.service';
import { LLM_PROVIDER_PORT } from './llm-provider.port';
import { SkillLoaderService } from './skill-loader.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      ChannelAccount,
      ChannelTaxonomyCache,
      AiRecipe,
    ]),
    ChannelsModule,
  ],
  controllers: [AiAgentController, AiRecipesController],
  providers: [
    AiAgentService,
    AiRecipesService,
    SkillLoaderService,
    LinkIngestionService,
    {
      provide: LLM_PROVIDER_PORT,
      useClass: GeminiLlmProvider,
    },
    {
      provide: CHANNEL_SYNC_PORT,
      useClass: DefaultChannelSyncAdapter,
    },
  ],
  exports: [AiAgentService, SkillLoaderService],
})
export class AiAgentModule {}
