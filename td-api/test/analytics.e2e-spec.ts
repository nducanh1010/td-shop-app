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
import { AnalyticsController } from '../src/channels/analytics/analytics.controller';
import { AnalyticsService } from '../src/channels/analytics/analytics.service';
import { ChannelsService } from '../src/channels/channels.service';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import { ChannelOrderSnapshot } from '../src/channels/entities/channel-order-snapshot.entity';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';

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

describe('Omnichannel Order & Revenue Analytics Snapshots (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let snapshotStore: ChannelOrderSnapshot[] = [];
  let snapSeq = 1;

  const accounts: ChannelAccount[] = [
    {
      id: 10,
      channelType: ChannelType.SHOPEE,
      externalAccountId: 'sp-10',
      accountName: 'TD Gia Dụng Shopee',
      status: ChannelAccountStatus.CONNECTED,
      encryptedAccessToken: 'enc',
      encryptedRefreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      metadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 20,
      channelType: ChannelType.TIKTOK,
      externalAccountId: 'tt-20',
      accountName: 'TD Gia Dụng TikTok',
      status: ChannelAccountStatus.CONNECTED,
      encryptedAccessToken: 'enc',
      encryptedRefreshToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
      metadata: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  const mockSnapshotRepo = {
    create: (data: Partial<ChannelOrderSnapshot>) =>
      ({ ...data }) as ChannelOrderSnapshot,
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: { channelAccountId: number; snapshotDate: string };
      }) =>
        snapshotStore.find(
          (s) =>
            s.channelAccountId === where.channelAccountId &&
            s.snapshotDate === where.snapshotDate,
        ) ?? null,
    ),
    save: vi.fn(async (entity: ChannelOrderSnapshot) => {
      if (!entity.id) {
        entity.id = snapSeq++;
        entity.createdAt = new Date();
      }
      entity.updatedAt = new Date();
      const idx = snapshotStore.findIndex((s) => s.id === entity.id);
      if (idx >= 0) {
        snapshotStore[idx] = entity;
      } else {
        snapshotStore.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async () =>
      [...snapshotStore].sort((a, b) =>
        a.snapshotDate.localeCompare(b.snapshotDate),
      ),
    ),
  };

  const mockAccountRepo = {
    find: vi.fn(async () => accounts),
    findOne: vi.fn(async ({ where }: { where: { id: number } }) =>
      accounts.find((a) => a.id === where.id) ?? null,
    ),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [AnalyticsController],
      providers: [
        TestJwtStrategy,
        AnalyticsService,
        {
          provide: ConfigService,
          useValue: new ConfigService({
            SHOPEE_MODE: 'mock',
            TIKTOK_MODE: 'mock',
          }),
        },
        {
          provide: ChannelsService,
          useValue: { ensureValidAccessToken: vi.fn(async () => 'token') },
        },
        {
          provide: getRepositoryToken(ChannelOrderSnapshot),
          useValue: mockSnapshotRepo,
        },
        {
          provide: getRepositoryToken(ChannelAccount),
          useValue: mockAccountRepo,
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
    snapshotStore = [];
    snapSeq = 1;
    vi.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('syncs Shopee & TikTok snapshots idempotently without duplicating rows', async () => {
    const sync1 = await request(app.getHttpServer())
      .post('/analytics/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ days: 5 })
      .expect(201);

    expect(sync1.body.data.accountsSynced).toBe(2);
    expect(sync1.body.data.snapshotsUpserted).toBe(10);
    expect(snapshotStore).toHaveLength(10);

    // Re-running sync for the same 5 days updates existing snapshots instead of duplicating
    await request(app.getHttpServer())
      .post('/analytics/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ days: 5 })
      .expect(201);

    expect(snapshotStore).toHaveLength(10);
  });

  it('returns aggregated KPIs, daily trend, and per-shop breakdown filtered by channelType', async () => {
    await request(app.getHttpServer())
      .post('/analytics/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ days: 3 })
      .expect(201);

    const allRes = await request(app.getHttpServer())
      .get('/analytics/summary')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(allRes.body.data.kpis.connectedShops).toBe(2);
    expect(allRes.body.data.kpis.totalOrders).toBeGreaterThan(0);
    expect(allRes.body.data.kpis.totalRevenue).toBeGreaterThan(0);
    expect(allRes.body.data.dailyTrend).toHaveLength(3);
    expect(allRes.body.data.shopBreakdown).toHaveLength(2);

    const shopeeOnly = await request(app.getHttpServer())
      .get('/analytics/summary?channelType=shopee')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(shopeeOnly.body.data.shopBreakdown).toHaveLength(1);
    expect(shopeeOnly.body.data.shopBreakdown[0].channelType).toBe('shopee');
  });
});
