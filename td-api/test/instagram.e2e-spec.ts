import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { vi } from 'vitest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { ChannelsService } from '../src/channels/channels.service';
import { DefaultOAuthProvider } from '../src/channels/default-oauth.provider';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import { InstagramPublisher } from '../src/channels/publishers/instagram.publisher';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';
import {
  MediaAsset,
  MediaAssetStatus,
} from '../src/media/entities/media-asset.entity';
import { HyperframesService } from '../src/media/hyperframes.service';
import { MediaController } from '../src/media/media.controller';
import { MediaService } from '../src/media/media.service';
import { YouTubeAdapter } from '../src/media/youtube.adapter';
import { Product, ProductCondition } from '../src/products/entities/product.entity';
import { StorageService } from '../src/storage/storage.service';

class TestJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: 'test-secret',
    });
  }

  validate(payload: { sub: number; email: string }) {
    return { userId: payload.sub, email: payload.email };
  }
}

describe('Instagram Reels Adapter & Multi-Channel Publish (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let mediaStore: MediaAsset[] = [];

  const mockProduct: Product = {
    id: 701,
    name: 'Máy xay sinh tố mini cầm tay',
    slug: 'may-xay-sinh-to-mini',
    description: 'Máy xay 6 lưỡi thép không gỉ sạc USB',
    condition: ProductCondition.NEW,
    brandName: 'Bear',
    images: ['https://cdn.example.com/blender.jpg'],
    weightKg: 0.6,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 22,
    productContext: {
      valueProposition: 'Xay nhuyễn đá trong 15 giây, mang đi mọi nơi',
      callToAction: 'Nhắn tin ngay để nhận giá ưu đãi!',
    },
    publishToWeb: true,
    variants: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const igAccount: ChannelAccount = {
    id: 301,
    channelType: ChannelType.INSTAGRAM,
    externalAccountId: '17841400000001',
    accountName: 'TD Gia Dụng Official IG',
    status: ChannelAccountStatus.CONNECTED,
    encryptedAccessToken: 'enc',
    encryptedRefreshToken: null,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockMediaRepo = {
    create: (data: Partial<MediaAsset>) => ({ ...data }) as MediaAsset,
    save: vi.fn(async (entity: MediaAsset) => {
      const idx = mediaStore.findIndex((m) => m.id === entity.id);
      if (idx >= 0) {
        mediaStore[idx] = entity;
      } else {
        mediaStore.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async () => mediaStore),
    findOne: vi.fn(
      async ({ where }: { where: { id: number } }) =>
        mediaStore.find((m) => m.id === where.id) ?? null,
    ),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [MediaController],
      providers: [
        TestJwtStrategy,
        MediaService,
        HyperframesService,
        YouTubeAdapter,
        InstagramPublisher,
        {
          provide: ConfigService,
          useValue: new ConfigService({
            NODE_ENV: 'test',
            META_MODE: 'mock',
          }),
        },
        { provide: getRepositoryToken(MediaAsset), useValue: mockMediaRepo },
        {
          provide: getRepositoryToken(Product),
          useValue: {
            findOne: vi.fn(async ({ where }: { where: { id: number } }) =>
              where.id === mockProduct.id ? mockProduct : null,
            ),
          },
        },
        { provide: StorageService, useValue: {} },
        {
          provide: ChannelsService,
          useValue: {
            getAccountEntity: vi.fn(async () => igAccount),
            ensureValidAccessToken: vi.fn(async () => 'ig-live-token'),
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    token = jwt.sign({ sub: 1, email: 'admin@tdshop.vn' }, 'test-secret', {
      expiresIn: '1h',
    });
  });

  beforeEach(() => {
    mediaStore = [
      {
        id: 11,
        productId: 701,
        title: 'Máy xay sinh tố mini - Reels',
        status: MediaAssetStatus.READY,
        provider: 'hyperframes',
        externalPreviewUrl: 'https://cdn-preview.hyperframes.local/hf-11.mp4',
        expiresAt: new Date(Date.now() + 86400_000),
        r2Key: 'videos/media-11.mp4',
        r2PublicUrl: 'https://r2.td-shop.test/videos/media-11.mp4',
        promptContext: {},
        youtubeMetadata: null,
        remoteVideoId: null,
        remoteVideoUrl: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('builds Meta/Instagram OAuth URL and exchanges code in mock mode', async () => {
    const oauth = new DefaultOAuthProvider(
      new ConfigService({ META_MODE: 'mock' }),
    );
    const url = oauth.buildAuthUrl(
      ChannelType.INSTAGRAM,
      'http://localhost:3000/channels/callback',
      'state-ig',
    );
    expect(url).toContain('code=mock-ig-code');

    const bundle = await oauth.exchangeCode(
      ChannelType.INSTAGRAM,
      'mock-ig-code',
      'ig-shop-99',
    );
    expect(bundle.externalAccountId).toBe('ig-shop-99');
    expect(bundle.accessToken).toContain('mock-ig-access-');
  });

  it('publishes approved R2 MediaAsset to Instagram Reels via endpoint', async () => {
    const res = await request(app.getHttpServer())
      .post('/media/assets/11/publish/instagram')
      .set('Authorization', `Bearer ${token}`)
      .send({
        accountId: 301,
        caption: 'Máy xay mini siêu tiện lợi #Reels',
      })
      .expect(201);

    expect(res.body.data.asset.status).toBe(MediaAssetStatus.PUBLISHED);
    expect(res.body.data.asset.remoteVideoId).toMatch(/^ig-reel-/);
    expect(res.body.data.asset.remoteVideoUrl).toContain(
      'https://www.instagram.com/reel/',
    );
  });

  it('creates Meta Graph Reels container, polls status, and handles container errors', async () => {
    const livePublisher = new InstagramPublisher(
      new ConfigService({ META_MODE: 'live' }),
    );

    const fetchMock = vi
      .fn()
      // 1. Create container
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'cnt-900' }),
      })
      // 2. Poll IN_PROGRESS
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status_code: 'IN_PROGRESS' }),
      })
      // 3. Poll FINISHED
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status_code: 'FINISHED' }),
      })
      // 4. media_publish
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'ig-live-777' }),
      });

    const originalFetch = global.fetch;
    global.fetch = fetchMock as unknown as typeof fetch;

    try {
      const result = await livePublisher.publish({
        account: igAccount,
        accessToken: 'ig-token',
        payload: {
          ig_user_id: igAccount.externalAccountId,
          media_type: 'REELS',
          video_url: 'https://r2.td-shop.test/videos/media-11.mp4',
          caption: 'Test Reels #GiaDung',
          share_to_feed: true,
        },
        product: mockProduct,
        remoteMediaIds: [],
      });

      expect(result.remoteItemId).toBe('ig-live-777');
      expect(fetchMock).toHaveBeenCalledTimes(4);

      // Verify ERROR container status throws BadRequestException
      fetchMock
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ id: 'cnt-err' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ status_code: 'ERROR' }),
        });

      await expect(
        livePublisher.publish({
          account: igAccount,
          accessToken: 'ig-token',
          payload: {
            ig_user_id: igAccount.externalAccountId,
            media_type: 'REELS',
            video_url: 'https://r2.td-shop.test/videos/media-11.mp4',
            caption: 'Test error',
          },
          product: mockProduct,
          remoteMediaIds: [],
        }),
      ).rejects.toThrow('Instagram Reels container failed with status: ERROR');
    } finally {
      global.fetch = originalFetch;
    }
  });
});
