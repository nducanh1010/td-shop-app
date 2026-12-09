import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { google } from 'googleapis';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { firstValueFrom, toArray } from 'rxjs';
import request from 'supertest';
import { vi } from 'vitest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { ChannelsService } from '../src/channels/channels.service';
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

describe('Hyperframes Video Stream, R2 Approval & YouTube Publish (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let mediaStore: MediaAsset[] = [];
  let mediaSeq = 1;
  let hyperframesService: HyperframesService;
  let youtubeAdapter: YouTubeAdapter;

  const mockProduct: Product = {
    id: 501,
    name: 'Nồi chiên không dầu 6L',
    slug: 'noi-chien-khong-dau-6l',
    description: 'Nồi chiên dung tích lớn cho gia đình',
    condition: ProductCondition.NEW,
    brandName: 'LocknLock',
    images: ['https://cdn.example.com/fryer-1.jpg'],
    weightKg: 4.5,
    lengthCm: 35,
    widthCm: 35,
    heightCm: 38,
    productContext: {
      valueProposition: 'Giảm 85% dầu mỡ, nấu nhanh trong 15 phút',
      targetBuyer: 'Gia đình 3-5 người',
      callToAction: 'Đặt ngay để nhận ưu đãi freeship!',
    },
    publishToWeb: true,
    variants: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  const youtubeAccount: ChannelAccount = {
    id: 201,
    channelType: ChannelType.YOUTUBE,
    externalAccountId: 'yt-ch-01',
    accountName: 'TD Gia Dụng Shorts',
    status: ChannelAccountStatus.CONNECTED,
    encryptedAccessToken: 'enc',
    encryptedRefreshToken: null,
    accessTokenExpiresAt: new Date(Date.now() + 3600_000),
    refreshTokenExpiresAt: null,
    metadata: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockMediaRepo = {
    create: (data: Partial<MediaAsset>) => ({ ...data }) as MediaAsset,
    save: vi.fn(async (entity: MediaAsset) => {
      if (!entity.id) {
        entity.id = mediaSeq++;
        entity.createdAt = new Date();
      }
      entity.updatedAt = new Date();
      const idx = mediaStore.findIndex((m) => m.id === entity.id);
      if (idx >= 0) {
        mediaStore[idx] = entity;
      } else {
        mediaStore.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async ({ where }: { where?: { productId?: number } }) => {
      if (where?.productId) {
        return mediaStore.filter((m) => m.productId === where.productId);
      }
      return [...mediaStore];
    }),
    findOne: vi.fn(async ({ where }: { where: { id: number } }) => {
      return mediaStore.find((m) => m.id === where.id) ?? null;
    }),
  };

  const mockProductRepo = {
    findOne: vi.fn(async ({ where }: { where: { id: number } }) =>
      where.id === mockProduct.id ? mockProduct : null,
    ),
  };

  const mockStorageService = {
    uploadBuffer: vi.fn(async (params: { fileName: string; folder?: string }) => ({
      key: `${params.folder || 'videos'}/${params.fileName}`,
      publicUrl: `https://r2.td-shop.test/${params.folder || 'videos'}/${params.fileName}`,
    })),
  };

  const mockChannelsService = {
    getAccountEntity: vi.fn(async (id: number) =>
      id === youtubeAccount.id ? youtubeAccount : null,
    ),
    ensureValidAccessToken: vi.fn(async () => 'yt-oauth-token-123'),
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
            YOUTUBE_MODE: 'mock',
          }),
        },
        { provide: getRepositoryToken(MediaAsset), useValue: mockMediaRepo },
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: StorageService, useValue: mockStorageService },
        { provide: ChannelsService, useValue: mockChannelsService },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    hyperframesService = app.get(HyperframesService);
    youtubeAdapter = app.get(YouTubeAdapter);
    token = jwt.sign({ sub: 1, email: 'admin@tdshop.vn' }, 'test-secret', {
      expiresIn: '1h',
    });
  });

  beforeEach(() => {
    mediaStore = [];
    mediaSeq = 1;
    vi.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('streams Hyperframes render progress via SSE without per-chunk DB writes and saves draft on completion', async () => {
    const startRes = await request(app.getHttpServer())
      .post('/media/render')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 501, aspectRatio: '9:16' })
      .expect(201);

    const { jobId } = startRes.body.data;
    expect(jobId).toMatch(/^hf-/);

    const events = await firstValueFrom(
      hyperframesService.getStream(jobId).pipe(toArray()),
    );

    expect(events.length).toBe(5);
    expect((events[events.length - 1].data as { stage: string }).stage).toBe(
      'completed',
    );
    expect(mediaStore).toHaveLength(1);
    expect(mediaStore[0].status).toBe(MediaAssetStatus.DRAFT);
    expect(mediaStore[0].externalPreviewUrl).toContain(jobId);
    expect(mediaStore[0].expiresAt).toBeInstanceOf(Date);
    expect(mediaStore[0].youtubeMetadata).toMatchObject({
      isShorts: true,
      privacyStatus: 'private',
    });
  });

  it('promotes draft MediaAsset to R2 on approval and publishes Shorts to YouTube', async () => {
    const startRes = await request(app.getHttpServer())
      .post('/media/render')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: 501 })
      .expect(201);

    await firstValueFrom(
      hyperframesService.getStream(startRes.body.data.jobId).pipe(toArray()),
    );

    const draftId = mediaStore[0].id;

    const approveRes = await request(app.getHttpServer())
      .post(`/media/assets/${draftId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(approveRes.body.data.status).toBe(MediaAssetStatus.READY);
    expect(approveRes.body.data.r2Key).toContain(`media-${draftId}.mp4`);
    expect(approveRes.body.data.r2PublicUrl).toContain('r2.td-shop.test');
    expect(mockStorageService.uploadBuffer).toHaveBeenCalledTimes(1);

    const patchRes = await request(app.getHttpServer())
      .patch(`/media/assets/${draftId}/youtube-metadata`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Nồi chiên 6L LocknLock Review #Shorts',
        privacyStatus: 'unlisted',
      })
      .expect(200);

    expect(patchRes.body.data.youtubeMetadata.title).toBe(
      'Nồi chiên 6L LocknLock Review #Shorts',
    );
    expect(patchRes.body.data.youtubeMetadata.privacyStatus).toBe('unlisted');

    const publishRes = await request(app.getHttpServer())
      .post(`/media/assets/${draftId}/publish/youtube`)
      .set('Authorization', `Bearer ${token}`)
      .send({ accountId: 201 })
      .expect(201);

    expect(publishRes.body.data.asset.status).toBe(MediaAssetStatus.PUBLISHED);
    expect(publishRes.body.data.asset.remoteVideoId).toMatch(/^yt-short-/);
    expect(publishRes.body.data.asset.remoteVideoUrl).toContain(
      'https://youtube.com/shorts/',
    );
  });

  it('maps YouTube payload via googleapis in live mode', async () => {
    const insertSpy = vi.fn().mockResolvedValue({
      data: { id: 'yt-live-999' },
    });
    const youtubeSpy = vi.spyOn(google, 'youtube').mockReturnValue({
      videos: { insert: insertSpy },
    } as unknown as ReturnType<typeof google.youtube>);

    const liveAdapter = new YouTubeAdapter(
      new ConfigService({ YOUTUBE_MODE: 'live' }),
    );
    const metadata = youtubeAdapter.buildYoutubeMetadata({
      product: mockProduct,
      mediaAsset: { id: 1 } as MediaAsset,
    });

    const result = await liveAdapter.publishVideo({
      accessToken: 'live-token',
      metadata,
      videoBuffer: Buffer.from('mp4-bytes'),
    });

    expect(result.remoteVideoId).toBe('yt-live-999');
    expect(result.remoteVideoUrl).toBe('https://youtube.com/shorts/yt-live-999');
    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(insertSpy.mock.calls[0][0].requestBody.snippet.title).toContain(
      '#Shorts',
    );

    youtubeSpy.mockRestore();
  });
});
