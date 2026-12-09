import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { AiAgentController } from '../src/ai-agent/ai-agent.controller';
import { AiAgentService } from '../src/ai-agent/ai-agent.service';
import { LinkIngestionService } from '../src/ai-agent/link-ingestion.service';
import {
  LLM_PROVIDER_PORT,
  LlmProviderPort,
} from '../src/ai-agent/llm-provider.port';
import { SkillLoaderService } from '../src/ai-agent/skill-loader.service';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import {
  CHANNEL_SYNC_PORT,
  ChannelSyncPort,
} from '../src/channels/channel-sync.port';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import { ChannelTaxonomyCache } from '../src/channels/entities/channel-taxonomy-cache.entity';
import { TokenCryptoService } from '../src/channels/token-crypto.service';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';
import { Product, ProductCondition } from '../src/products/entities/product.entity';

class TestJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: 'test-secret',
    });
  }
  validate(payload: unknown) {
    return payload;
  }
}

describe('AI Agent, Skills & Link Ingestion (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let tokenCrypto: TokenCryptoService;

  const products: Product[] = [
    {
      id: 10,
      name: 'Noi Chien Draft',
      slug: 'noi-chien-draft',
      description: null,
      condition: ProductCondition.NEW,
      brandName: null,
      images: [],
      weightKg: 0.5,
      lengthCm: 10,
      widthCm: 10,
      heightCm: 10,
      productContext: null,
      publishToWeb: false,
      variants: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    },
  ];

  const accounts: ChannelAccount[] = [];

  const mockProductRepo = {
    findOne: vi.fn(async ({ where }: { where: { id?: number } }) =>
      products.find((p) => p.id === where.id) ?? null,
    ),
    save: vi.fn(async (entity: Product) => entity),
  };

  const mockAccountRepo = {
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: {
          channelType?: ChannelType;
          externalAccountId?: string;
          status?: ChannelAccountStatus;
        };
      }) =>
        accounts.find(
          (a) =>
            a.channelType === where.channelType &&
            a.externalAccountId === where.externalAccountId &&
            a.status === where.status,
        ) ?? null,
    ),
  };

  const mockTaxonomyRepo = {
    find: vi.fn(async () => []),
  };

  const mockSyncPort: ChannelSyncPort = {
    fetchTaxonomy: vi.fn(async () => []),
    fetchLegacyListings: vi.fn(async () => [
      {
        remoteItemId: '555666',
        name: 'Noi Chien Chinh Hang Shop Minh',
        description: 'Cong suat 1500W',
        images: ['https://cdn.example.com/own.jpg'],
        variants: [{ sku: 'OWN-1', title: '5L', price: 1100000, stock: 20 }],
      },
    ]),
  };

  const mockLlmProvider: LlmProviderPort = {
    generateProductDraft: vi.fn(async () => ({
      productContext: {
        targetAudience: 'Gia đình trẻ 2-5 người',
        usp: ['Dung tích 5L rộng rãi', 'Công suất 1500W chiên nhanh', 'Bảo hành 12 tháng'],
        tone: 'Thực tế, đáng tin cậy',
        summaryMarkdown: 'Nồi chiên không dầu 5L 1500W cho gia đình trẻ.',
        suggestedCategoryKeyword: 'Nồi chiên không dầu',
      },
      productDraft: {
        name: 'Nồi Chiên Không Dầu 5L 1500W Chống Dính',
        brandName: 'TD Home',
        description: 'Nồi chiên không dầu dung tích 5L...',
        weightKg: 4.2,
        lengthCm: 35,
        widthCm: 35,
        heightCm: 38,
        variants: [
          { sku: 'TD-NCKD-5L', title: 'Đen 5L', price: 0, stock: 10 },
        ],
      },
      clarifyingQuestions: ['Sản phẩm có bảo hành chính hãng mấy tháng?'],
    })),
    streamChat: vi.fn(async () => {
      const encoder = new TextEncoder();
      return new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('Xin chào! '));
          controller.enqueue(encoder.encode('Bạn muốn bán sản phẩm gì?'));
          controller.close();
        },
      });
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [AiAgentController],
      providers: [
        AiAgentService,
        SkillLoaderService,
        LinkIngestionService,
        TokenCryptoService,
        TestJwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: (k: string) =>
              k === 'CHANNEL_TOKEN_ENCRYPTION_KEY'
                ? 'unit-test-32-byte-secret-key'
                : undefined,
          },
        },
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: getRepositoryToken(ChannelAccount), useValue: mockAccountRepo },
        {
          provide: getRepositoryToken(ChannelTaxonomyCache),
          useValue: mockTaxonomyRepo,
        },
        { provide: CHANNEL_SYNC_PORT, useValue: mockSyncPort },
        { provide: LLM_PROVIDER_PORT, useValue: mockLlmProvider },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    tokenCrypto = moduleFixture.get(TokenCryptoService);
    accounts.push({
      id: 1,
      channelType: ChannelType.SHOPEE,
      externalAccountId: '111222',
      accountName: 'Shop Cua Minh',
      status: ChannelAccountStatus.CONNECTED,
      encryptedAccessToken: tokenCrypto.encrypt('access-own'),
      encryptedRefreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      metadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    token = jwt.sign({ id: 1, username: 'admin' }, 'test-secret');
  });

  afterAll(async () => {
    await app.close();
  });

  it('loads standard SKILL.md files via SkillLoaderService', async () => {
    const res = await request(app.getHttpServer())
      .get('/ai-agent/skills')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'product-direction' }),
      ]),
    );
  });

  it('routes own-shop Shopee URL to SDK and competitor URL to competitor_blocked', async () => {
    const ownRes = await request(app.getHttpServer())
      .post('/ai-agent/ingest-link')
      .set('Authorization', `Bearer ${token}`)
      .send({ url: 'https://shopee.vn/noi-chien-i.111222.555666' })
      .expect(201);

    expect(ownRes.body.data.source).toBe('own_channel_sdk');
    expect(ownRes.body.data.title).toBe('Noi Chien Chinh Hang Shop Minh');

    const compRes = await request(app.getHttpServer())
      .post('/ai-agent/ingest-link')
      .set('Authorization', `Bearer ${token}`)
      .send({ url: 'https://shopee.vn/noi-chien-doi-thu-i.999888.777666' })
      .expect(201);

    expect(compRes.body.data.source).toBe('competitor_blocked');
  });

  it('generates structured draft and persists ProductContext onto Product', async () => {
    const res = await request(app.getHttpServer())
      .post('/ai-agent/generate-draft')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId: 10,
        prompt: 'Nồi chiên không dầu 5L 1500W',
      })
      .expect(201);

    expect(res.body.data.savedToProductId).toBe(10);
    expect(products[0].productContext).toMatchObject({
      targetAudience: 'Gia đình trẻ 2-5 người',
    });
    expect(res.body.data.output.productDraft.name).toContain('Nồi Chiên');
  });

  it('streams SSE chat responses cleanly', async () => {
    const res = await request(app.getHttpServer())
      .post('/ai-agent/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        messages: [{ role: 'user', content: 'Tạo giúp mình nồi chiên 5L' }],
      })
      .expect(201);

    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.text).toContain('Xin chào!');
    expect(res.text).toContain('[DONE]');
  });
});
