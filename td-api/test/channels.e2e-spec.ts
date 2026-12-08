import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { ChannelsController } from '../src/channels/channels.controller';
import { ChannelSyncService } from '../src/channels/channel-sync.service';
import { ChannelsService } from '../src/channels/channels.service';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from '../src/channels/entities/channel-account.entity';
import {
  OAUTH_PROVIDER_PORT,
  OAuthProviderPort,
} from '../src/channels/oauth-provider.port';
import { TokenCryptoService } from '../src/channels/token-crypto.service';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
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
  validate(payload: unknown) {
    return payload;
  }
}

describe('Channels OAuth & Token Refresh (e2e)', () => {
  let app: INestApplication;
  let channelsService: ChannelsService;
  let tokenCrypto: TokenCryptoService;
  let token: string;
  const accounts: ChannelAccount[] = [];

  const mockAccountRepo = {
    create: vi.fn((data: Partial<ChannelAccount>) => ({ ...data })),
    save: vi.fn(async (entity: ChannelAccount) => {
      if (!entity.id) {
        entity.id = accounts.length + 1;
        entity.createdAt = new Date();
        entity.updatedAt = new Date();
        accounts.push(entity);
      } else {
        entity.updatedAt = new Date();
      }
      return entity;
    }),
    findOne: vi.fn(
      async ({
        where,
      }: {
        where: {
          id?: number;
          channelType?: ChannelType;
          externalAccountId?: string;
        };
      }) => {
        if (where.id !== undefined) {
          return accounts.find((a) => a.id === where.id) ?? null;
        }
        return (
          accounts.find(
            (a) =>
              a.channelType === where.channelType &&
              a.externalAccountId === where.externalAccountId,
          ) ?? null
        );
      },
    ),
    find: vi.fn(
      async (opts?: { where?: { status?: ChannelAccountStatus; accessTokenExpiresAt?: unknown } }) => {
        if (opts?.where?.status === ChannelAccountStatus.CONNECTED) {
          const threshold = new Date(Date.now() + 30 * 60 * 1000);
          return accounts.filter(
            (a) =>
              a.status === ChannelAccountStatus.CONNECTED &&
              a.accessTokenExpiresAt &&
              a.accessTokenExpiresAt < threshold,
          );
        }
        return [...accounts];
      },
    ),
  };

  const mockOAuthProvider: OAuthProviderPort = {
    buildAuthUrl: vi.fn(
      (channelType, redirectUri, state) =>
        `https://auth.example.com/${channelType}?redirect=${encodeURIComponent(redirectUri)}&state=${state}`,
    ),
    exchangeCode: vi.fn(async (channelType, code, externalAccountId) => ({
      externalAccountId: externalAccountId || `${channelType}-shop-99`,
      accountName: `Shop ${code}`,
      accessToken: `access-${code}`,
      refreshToken: `refresh-${code}`,
      expiresInSeconds: 3600,
    })),
    refreshToken: vi.fn(async (_channelType, refreshToken, externalAccountId) => {
      if (refreshToken === 'revoked-refresh') {
        throw new Error('Refresh token revoked');
      }
      return {
        externalAccountId,
        accountName: `Refreshed ${externalAccountId}`,
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        expiresInSeconds: 7200,
      };
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [ChannelsController],
      providers: [
        ChannelsService,
        TokenCryptoService,
        TestJwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'CHANNEL_TOKEN_ENCRYPTION_KEY'
                ? 'unit-test-32-byte-secret-key'
                : undefined,
          },
        },
        { provide: getRepositoryToken(ChannelAccount), useValue: mockAccountRepo },
        { provide: OAUTH_PROVIDER_PORT, useValue: mockOAuthProvider },
        { provide: ChannelSyncService, useValue: {} },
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

    channelsService = moduleFixture.get(ChannelsService);
    tokenCrypto = moduleFixture.get(TokenCryptoService);
    token = jwt.sign({ id: 1, username: 'admin' }, 'test-secret');
  });

  afterAll(async () => {
    await app.close();
  });

  it('encrypts and decrypts OAuth tokens round-trip', () => {
    const cipher = tokenCrypto.encrypt('secret-token-123');
    expect(cipher).not.toContain('secret-token-123');
    expect(tokenCrypto.decrypt(cipher)).toBe('secret-token-123');
  });

  it('generates OAuth URL and connects multiple accounts per channel without exposing tokens', async () => {
    const authRes = await request(app.getHttpServer())
      .post('/channels/shopee/oauth-url')
      .set('Authorization', `Bearer ${token}`)
      .send({ redirectUri: 'http://localhost:3000/channels/callback' })
      .expect(201);

    expect(authRes.body.data.authUrl).toContain('https://auth.example.com/shopee');

    const shop1 = await request(app.getHttpServer())
      .post('/channels/shopee/callback')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'code-1', externalAccountId: 'shopee-1', accountName: 'Gia Dung HCM' })
      .expect(201);

    const shop2 = await request(app.getHttpServer())
      .post('/channels/shopee/callback')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'code-2', externalAccountId: 'shopee-2', accountName: 'Gia Dung HN' })
      .expect(201);

    expect(shop1.body.data.encryptedAccessToken).toBeUndefined();
    expect(shop2.body.data.accountName).toBe('Gia Dung HN');

    const listRes = await request(app.getHttpServer())
      .get('/channels')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(2);
  });

  it('refreshes expiring tokens automatically and marks failed refresh as expired', async () => {
    accounts[0].accessTokenExpiresAt = new Date(Date.now() + 60 * 1000);
    accounts[1].accessTokenExpiresAt = new Date(Date.now() + 60 * 1000);
    accounts[1].encryptedRefreshToken = tokenCrypto.encrypt('revoked-refresh');

    const result = await channelsService.refreshExpiringTokens();
    expect(result).toEqual({ refreshed: 1, failed: 1 });
    expect(accounts[0].status).toBe(ChannelAccountStatus.CONNECTED);
    expect(tokenCrypto.decrypt(accounts[0].encryptedAccessToken)).toBe(
      'new-access-token',
    );
    expect(accounts[1].status).toBe(ChannelAccountStatus.EXPIRED);
  });

  it('disconnects an account cleanly', async () => {
    const res = await request(app.getHttpServer())
      .delete('/channels/1')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.status).toBe('disconnected');
  });
});
