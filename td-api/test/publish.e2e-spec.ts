import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import {
  ChannelListing,
  ChannelListingStatus,
} from '../src/channels/entities/channel-listing.entity';
import {
  ChannelTaxonomyCache,
  TaxonomyItemType,
} from '../src/channels/entities/channel-taxonomy-cache.entity';
import {
  PublishJob,
  PublishJobStatus,
} from '../src/channels/entities/publish-job.entity';
import { PublishController } from '../src/channels/publish/publish.controller';
import { PublishService } from '../src/channels/publish/publish.service';
import { CHANNEL_PUBLISHERS } from '../src/channels/publishers/channel-publisher.port';
import { ShopeePublisher } from '../src/channels/publishers/shopee.publisher';
import { TikTokPublisher } from '../src/channels/publishers/tiktok.publisher';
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

describe('Auto-Fill Payload, Preview & Publish Pipeline (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let tokenCrypto: TokenCryptoService;
  let shopeePublisher: ShopeePublisher;

  const products: Product[] = [];
  const accounts: ChannelAccount[] = [];
  const taxonomy: ChannelTaxonomyCache[] = [];
  const listings: ChannelListing[] = [];
  const jobs: PublishJob[] = [];

  const mockProductRepo = {
    findOne: vi.fn(async ({ where }: { where: { id?: number } }) =>
      products.find((p) => p.id === where.id) ?? null,
    ),
  };

  const mockAccountRepo = {
    findOne: vi.fn(async ({ where }: { where: { id?: number } }) =>
      accounts.find((a) => a.id === where.id) ?? null,
    ),
  };

  const mockTaxonomyRepo = {
    find: vi.fn(async ({ where }: { where: { channelAccountId: number } }) =>
      taxonomy.filter((t) => t.channelAccountId === where.channelAccountId),
    ),
  };

  const mockListingRepo = {
    create: vi.fn((data: Partial<ChannelListing>) => ({ ...data })),
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: { id?: number; productId?: number; channelAccountId?: number };
      }) => {
        if (where.id !== undefined) {
          return listings.find((l) => l.id === where.id) ?? null;
        }
        return (
          listings.find(
            (l) =>
              l.productId === where.productId &&
              l.channelAccountId === where.channelAccountId,
          ) ?? null
        );
      },
    ),
    save: vi.fn(async (entity: ChannelListing) => {
      if (!entity.id) {
        entity.id = listings.length + 1;
        listings.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async () => [...listings]),
  };

  const mockJobRepo = {
    create: vi.fn((data: Partial<PublishJob>) => ({
      attempts: 0,
      ...data,
    })),
    findOne: vi.fn(async ({ where }: { where: { id?: number } }) =>
      jobs.find((j) => j.id === where.id) ?? null,
    ),
    save: vi.fn(async (entity: PublishJob) => {
      if (!entity.id) {
        entity.id = jobs.length + 1;
        entity.createdAt = new Date();
        entity.updatedAt = new Date();
        jobs.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async () => [...jobs]),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [PublishController],
      providers: [
        PublishService,
        ShopeePublisher,
        TikTokPublisher,
        TokenCryptoService,
        TestJwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              const map: Record<string, string> = {
                CHANNEL_TOKEN_ENCRYPTION_KEY: 'unit-test-32-byte-secret-key',
                SHOPEE_MODE: 'mock',
                TIKTOK_MODE: 'mock',
              };
              return map[key];
            },
          },
        },
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: getRepositoryToken(ChannelAccount), useValue: mockAccountRepo },
        {
          provide: getRepositoryToken(ChannelTaxonomyCache),
          useValue: mockTaxonomyRepo,
        },
        { provide: getRepositoryToken(ChannelListing), useValue: mockListingRepo },
        { provide: getRepositoryToken(PublishJob), useValue: mockJobRepo },
        {
          provide: CHANNEL_PUBLISHERS,
          useFactory: (shopee: ShopeePublisher, tiktok: TikTokPublisher) => [
            shopee,
            tiktok,
          ],
          inject: [ShopeePublisher, TikTokPublisher],
        },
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
    shopeePublisher = moduleFixture.get(ShopeePublisher);

    products.push({
      id: 1,
      name: 'Noi Chien Khong Dau 5L',
      slug: 'noi-chien-5l',
      description: 'Noi chien khong dau cong suat 1500W cho gia dinh',
      condition: ProductCondition.NEW,
      brandName: 'TD Home',
      images: ['https://cdn.example.com/nckd-1.jpg'],
      weightKg: 4.2,
      lengthCm: 35,
      widthCm: 35,
      heightCm: 38,
      productContext: {
        suggestedCategoryKeyword: 'Nồi chiên',
        summaryMarkdown: 'Nồi chiên không dầu 5L',
      },
      publishToWeb: true,
      variants: [
        {
          id: 1,
          productId: 1,
          sku: 'NCKD-5L',
          title: 'Den 5L',
          price: 1290000,
          stock: 20,
          attributes: null,
          product: undefined as unknown as Product,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    accounts.push({
      id: 1,
      channelType: ChannelType.SHOPEE,
      externalAccountId: 'mock-shopee-1',
      accountName: 'Shopee Gia Dung',
      status: ChannelAccountStatus.CONNECTED,
      encryptedAccessToken: tokenCrypto.encrypt('mock-access-token'),
      encryptedRefreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      metadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    taxonomy.push(
      {
        id: 1,
        channelAccountId: 1,
        channelType: ChannelType.SHOPEE,
        itemType: TaxonomyItemType.CATEGORY,
        externalId: '100630',
        parentExternalId: null,
        name: 'Thiết bị điện gia dụng > Nồi chiên không dầu',
        isLeaf: true,
        payload: null,
        syncedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 2,
        channelAccountId: 1,
        channelType: ChannelType.SHOPEE,
        itemType: TaxonomyItemType.LOGISTIC,
        externalId: '50021',
        parentExternalId: null,
        name: 'Nhanh',
        isLeaf: true,
        payload: null,
        syncedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    );

    token = jwt.sign({ id: 1, username: 'admin' }, 'test-secret');
  });

  afterAll(async () => {
    await app.close();
  });

  it('auto-fills Shopee draft_payload from taxonomy cache and marks job pending_approval', async () => {
    const res = await request(app.getHttpServer())
      .post('/publish/prepare')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 1, channelAccountId: 1 })
      .expect(201);

    expect(res.body.data.validation.valid).toBe(true);
    expect(res.body.data.job.status).toBe(PublishJobStatus.PENDING_APPROVAL);
    expect(res.body.data.listing.remoteCategoryId).toBe('100630');
    expect(res.body.data.listing.draftPayload.category_id).toBe(100630);
  });

  it('allows editing draft_payload, publishes via adapter, and reuses remote_media_map', async () => {
    const spyUpload = vi.spyOn(shopeePublisher, 'uploadMedia');

    await request(app.getHttpServer())
      .patch('/publish/listings/1/payload')
      .set('Authorization', `Bearer ${token}`)
      .send({
        draftPayload: {
          ...listings[0].draftPayload,
          item_name: 'Noi Chien Khong Dau 5L Cao Cap',
        },
      })
      .expect(200);

    const submitRes = await request(app.getHttpServer())
      .post('/publish/listings/1/submit')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(submitRes.body.data.job.status).toBe(PublishJobStatus.PUBLISHED);
    expect(listings[0].syncStatus).toBe(ChannelListingStatus.PUBLISHED);
    expect(listings[0].remoteMediaMap).toHaveProperty(
      'https://cdn.example.com/nckd-1.jpg',
    );
    expect(spyUpload).toHaveBeenCalledTimes(1);

    // Second submit reuses cached remote_media_map entry
    await request(app.getHttpServer())
      .post('/publish/listings/1/submit')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    const secondUploadResult = await spyUpload.mock.results[1].value;
    expect(secondUploadResult.remoteMediaMap).toEqual(
      listings[0].remoteMediaMap,
    );
  });

  it('supports retrying a failed PublishJob', async () => {
    const failedJob: PublishJob = {
      id: 99,
      channelListingId: 1,
      productId: 1,
      channelAccountId: 1,
      channelType: ChannelType.SHOPEE,
      status: PublishJobStatus.FAILED,
      sanitizedRequest: null,
      sanitizedResponse: null,
      errorMessage: 'Temporary timeout',
      attempts: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    jobs.push(failedJob);

    const retryRes = await request(app.getHttpServer())
      .post('/publish/jobs/99/retry')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(retryRes.body.data.job.status).toBe(PublishJobStatus.PUBLISHED);
    expect(retryRes.body.data.job.attempts).toBe(2);
  });
});
