import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import {
  CHANNEL_SYNC_PORT,
  ChannelSyncPort,
} from '../src/channels/channel-sync.port';
import {
  CHANNEL_SYNC_QUEUE,
  ChannelSyncService,
} from '../src/channels/channel-sync.service';
import { ChannelsController } from '../src/channels/channels.controller';
import { ChannelsService } from '../src/channels/channels.service';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import { ChannelListing } from '../src/channels/entities/channel-listing.entity';
import {
  ChannelTaxonomyCache,
  TaxonomyItemType,
} from '../src/channels/entities/channel-taxonomy-cache.entity';
import { OAUTH_PROVIDER_PORT } from '../src/channels/oauth-provider.port';
import { TokenCryptoService } from '../src/channels/token-crypto.service';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';
import { Product } from '../src/products/entities/product.entity';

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

describe('Taxonomy Sync & Legacy Import (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let tokenCrypto: TokenCryptoService;

  const accounts: ChannelAccount[] = [];
  const taxonomyRows: ChannelTaxonomyCache[] = [];
  const listings: ChannelListing[] = [];
  const products: Product[] = [];
  let remoteMode: 'empty' | 'has-items' = 'empty';

  const mockAccountRepo = {
    findOne: vi.fn(async ({ where }: { where: { id?: number } }) =>
      accounts.find((a) => a.id === where.id) ?? null,
    ),
  };

  const mockTaxonomyRepo = {
    create: vi.fn((data: Partial<ChannelTaxonomyCache>) => ({ ...data })),
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: {
          channelAccountId: number;
          itemType: TaxonomyItemType;
          externalId: string;
        };
      }) =>
        taxonomyRows.find(
          (r) =>
            r.channelAccountId === where.channelAccountId &&
            r.itemType === where.itemType &&
            r.externalId === where.externalId,
        ) ?? null,
    ),
    save: vi.fn(async (entity: ChannelTaxonomyCache) => {
      if (!entity.id) {
        entity.id = taxonomyRows.length + 1;
        taxonomyRows.push(entity);
      }
      return entity;
    }),
    find: vi.fn(
      async ({
        where,
      }: {
        where: { channelAccountId: number; itemType?: TaxonomyItemType };
      }) =>
        taxonomyRows.filter(
          (r) =>
            r.channelAccountId === where.channelAccountId &&
            (!where.itemType || r.itemType === where.itemType),
        ),
    ),
  };

  const mockListingRepo = {
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: { channelAccountId: number; remoteItemId: string };
      }) =>
        listings.find(
          (l) =>
            l.channelAccountId === where.channelAccountId &&
            l.remoteItemId === where.remoteItemId,
        ) ?? null,
    ),
    save: vi.fn(async (entity: ChannelListing) => {
      if (!entity.id) {
        entity.id = listings.length + 1;
        listings.push(entity);
      }
      return entity;
    }),
  };

  const mockDataSource = {
    transaction: vi.fn(async (cb: (manager: unknown) => Promise<void>) => {
      const manager = {
        create: (_cls: unknown, data: Record<string, unknown>) => ({ ...data }),
        save: async (cls: unknown, entity: Record<string, unknown>) => {
          if (cls === Product) {
            entity.id = products.length + 1;
            products.push(entity as unknown as Product);
          } else if (cls === ChannelListing) {
            entity.id = listings.length + 1;
            listings.push(entity as unknown as ChannelListing);
          }
          return entity;
        },
      };
      return cb(manager);
    }),
  };

  const mockSyncPort: ChannelSyncPort = {
    fetchTaxonomy: vi.fn(async () => [
      {
        itemType: TaxonomyItemType.CATEGORY,
        externalId: '100630',
        name: 'Noi Chien Khong Dau',
        isLeaf: true,
      },
      {
        itemType: TaxonomyItemType.ATTRIBUTE,
        externalId: '100142',
        parentExternalId: '100630',
        name: 'Dung tich',
        isLeaf: true,
      },
    ]),
    fetchLegacyListings: vi.fn(async () =>
      remoteMode === 'empty'
        ? []
        : [
            {
              remoteItemId: '998877',
              remoteCategoryId: '100630',
              name: 'Am Sieu Toc 1.8L',
              variants: [
                { sku: 'AST-18L', title: 'Inox', price: 290000, stock: 12 },
              ],
            },
          ],
    ),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [ChannelsController],
      providers: [
        ChannelsService,
        ChannelSyncService,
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
        { provide: getRepositoryToken(ChannelAccount), useValue: mockAccountRepo },
        {
          provide: getRepositoryToken(ChannelTaxonomyCache),
          useValue: mockTaxonomyRepo,
        },
        { provide: getRepositoryToken(ChannelListing), useValue: mockListingRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: OAUTH_PROVIDER_PORT, useValue: {} },
        { provide: CHANNEL_SYNC_PORT, useValue: mockSyncPort },
        { provide: getQueueToken(CHANNEL_SYNC_QUEUE), useValue: { add: vi.fn() } },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    tokenCrypto = moduleFixture.get(TokenCryptoService);
    accounts.push({
      id: 1,
      channelType: ChannelType.SHOPEE,
      externalAccountId: 'shop-1',
      accountName: 'Shop Moi',
      status: ChannelAccountStatus.CONNECTED,
      encryptedAccessToken: tokenCrypto.encrypt('access-1'),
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

  it('syncs taxonomy for a brand-new shop with 0 products and serves cached items', async () => {
    const syncRes = await request(app.getHttpServer())
      .post('/channels/1/sync-taxonomy')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(syncRes.body.data).toEqual({ synced: 2 });

    const taxRes = await request(app.getHttpServer())
      .get('/channels/1/taxonomy?itemType=category')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(taxRes.body.data).toHaveLength(1);
    expect(taxRes.body.data[0].externalId).toBe('100630');
  });

  it('gracefully no-ops legacy import for 0-product shop and imports idempotently when items exist', async () => {
    remoteMode = 'empty';
    const emptyRes = await request(app.getHttpServer())
      .post('/channels/1/import-listings')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(emptyRes.body.data).toEqual({ imported: 0, updated: 0 });

    remoteMode = 'has-items';
    const firstImport = await request(app.getHttpServer())
      .post('/channels/1/import-listings')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(firstImport.body.data).toEqual({ imported: 1, updated: 0 });
    expect(products).toHaveLength(1);

    const secondImport = await request(app.getHttpServer())
      .post('/channels/1/import-listings')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(secondImport.body.data).toEqual({ imported: 0, updated: 1 });
    expect(products).toHaveLength(1);
  });
});
