import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { LessThan, Repository } from 'typeorm';
import {
  ChannelAccountPublicDto,
  OAuthCallbackDto,
} from './dto/channel-oauth.dto';
import {
  ChannelAccount,
  ChannelAccountStatus,
  ChannelType,
} from './entities/channel-account.entity';
import {
  OAUTH_PROVIDER_PORT,
  OAuthProviderPort,
  OAuthTokenBundle,
} from './oauth-provider.port';
import { TokenCryptoService } from './token-crypto.service';

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;
const REFRESH_BUFFER_MS = 30 * 60 * 1000;

@Injectable()
export class ChannelsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ChannelsService.name);
  private refreshTimer?: ReturnType<typeof setInterval>;

  constructor(
    @InjectRepository(ChannelAccount)
    private readonly accountRepo: Repository<ChannelAccount>,
    private readonly tokenCrypto: TokenCryptoService,
    @Inject(OAUTH_PROVIDER_PORT)
    private readonly oauthProvider: OAuthProviderPort,
  ) {}

  onModuleInit(): void {
    this.refreshTimer = setInterval(() => {
      void this.refreshExpiringTokens().catch((err) => {
        this.logger.warn(
          `Background token refresh failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }, REFRESH_INTERVAL_MS);
    this.refreshTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }
  }

  private toPublicDto(account: ChannelAccount): ChannelAccountPublicDto {
    return {
      id: account.id,
      channelType: account.channelType,
      externalAccountId: account.externalAccountId,
      accountName: account.accountName,
      status: account.status,
      accessTokenExpiresAt: account.accessTokenExpiresAt,
      refreshTokenExpiresAt: account.refreshTokenExpiresAt,
      metadata: account.metadata,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  createAuthUrl(channelType: ChannelType, redirectUri: string) {
    const state = randomUUID();
    const authUrl = this.oauthProvider.buildAuthUrl(
      channelType,
      redirectUri,
      state,
    );
    return { authUrl, state };
  }

  async handleCallback(
    channelType: ChannelType,
    dto: OAuthCallbackDto,
  ): Promise<ChannelAccountPublicDto> {
    let bundle: OAuthTokenBundle;

    if (dto.accessToken && dto.externalAccountId) {
      bundle = {
        externalAccountId: dto.externalAccountId,
        accountName:
          dto.accountName || `${channelType.toUpperCase()} (${dto.externalAccountId})`,
        accessToken: dto.accessToken,
        refreshToken: dto.refreshToken ?? null,
        expiresInSeconds: dto.expiresInSeconds ?? 14400,
        metadata: dto.metadata,
      };
    } else if (dto.code) {
      bundle = await this.oauthProvider.exchangeCode(
        channelType,
        dto.code,
        dto.externalAccountId,
      );
      if (dto.accountName) {
        bundle.accountName = dto.accountName;
      }
    } else {
      throw new BadRequestException(
        'Either code or accessToken + externalAccountId is required',
      );
    }

    const now = Date.now();
    const accessExpiresAt = new Date(now + bundle.expiresInSeconds * 1000);
    const refreshExpiresAt = bundle.refreshExpiresInSeconds
      ? new Date(now + bundle.refreshExpiresInSeconds * 1000)
      : null;

    let account = await this.accountRepo.findOne({
      where: {
        channelType,
        externalAccountId: bundle.externalAccountId,
      },
    });

    if (!account) {
      account = this.accountRepo.create({
        channelType,
        externalAccountId: bundle.externalAccountId,
        accountName: bundle.accountName,
        status: ChannelAccountStatus.CONNECTED,
        encryptedAccessToken: this.tokenCrypto.encrypt(bundle.accessToken),
        encryptedRefreshToken: bundle.refreshToken
          ? this.tokenCrypto.encrypt(bundle.refreshToken)
          : null,
        accessTokenExpiresAt: accessExpiresAt,
        refreshTokenExpiresAt: refreshExpiresAt,
        metadata: bundle.metadata ?? dto.metadata ?? null,
      });
    } else {
      account.accountName = bundle.accountName;
      account.status = ChannelAccountStatus.CONNECTED;
      account.encryptedAccessToken = this.tokenCrypto.encrypt(
        bundle.accessToken,
      );
      if (bundle.refreshToken) {
        account.encryptedRefreshToken = this.tokenCrypto.encrypt(
          bundle.refreshToken,
        );
      }
      account.accessTokenExpiresAt = accessExpiresAt;
      if (refreshExpiresAt) {
        account.refreshTokenExpiresAt = refreshExpiresAt;
      }
      if (bundle.metadata || dto.metadata) {
        account.metadata = bundle.metadata ?? dto.metadata ?? account.metadata;
      }
    }

    const saved = await this.accountRepo.save(account);
    return this.toPublicDto(saved);
  }

  async findAll(): Promise<ChannelAccountPublicDto[]> {
    const accounts = await this.accountRepo.find({
      order: { createdAt: 'DESC' },
    });
    return accounts.map((a) => this.toPublicDto(a));
  }

  async refreshAccount(id: number): Promise<ChannelAccountPublicDto> {
    const account = await this.accountRepo.findOne({ where: { id } });
    if (!account) {
      throw new NotFoundException(`Channel account #${id} not found`);
    }
    if (!account.encryptedRefreshToken) {
      throw new BadRequestException(
        `Channel account #${id} has no refresh token`,
      );
    }

    const rawRefresh = this.tokenCrypto.decrypt(account.encryptedRefreshToken);
    try {
      const bundle = await this.oauthProvider.refreshToken(
        account.channelType,
        rawRefresh,
        account.externalAccountId,
      );
      account.encryptedAccessToken = this.tokenCrypto.encrypt(
        bundle.accessToken,
      );
      if (bundle.refreshToken) {
        account.encryptedRefreshToken = this.tokenCrypto.encrypt(
          bundle.refreshToken,
        );
      }
      account.accessTokenExpiresAt = new Date(
        Date.now() + bundle.expiresInSeconds * 1000,
      );
      account.status = ChannelAccountStatus.CONNECTED;
      const saved = await this.accountRepo.save(account);
      return this.toPublicDto(saved);
    } catch (err) {
      account.status = ChannelAccountStatus.EXPIRED;
      await this.accountRepo.save(account);
      throw err;
    }
  }

  async refreshExpiringTokens(): Promise<{ refreshed: number; failed: number }> {
    const threshold = new Date(Date.now() + REFRESH_BUFFER_MS);
    const expiring = await this.accountRepo.find({
      where: {
        status: ChannelAccountStatus.CONNECTED,
        accessTokenExpiresAt: LessThan(threshold),
      },
    });

    let refreshed = 0;
    let failed = 0;

    for (const account of expiring) {
      if (!account.encryptedRefreshToken) {
        continue;
      }
      try {
        await this.refreshAccount(account.id);
        refreshed += 1;
      } catch {
        failed += 1;
      }
    }

    return { refreshed, failed };
  }

  async getAccountEntity(id: number): Promise<ChannelAccount> {
    const account = await this.accountRepo.findOne({ where: { id } });
    if (!account) {
      throw new NotFoundException(`Channel account #${id} not found`);
    }
    return account;
  }

  async ensureValidAccessToken(id: number): Promise<string> {
    const account = await this.getAccountEntity(id);
    if (
      account.accessTokenExpiresAt &&
      account.accessTokenExpiresAt.getTime() < Date.now() + 60_000 &&
      account.encryptedRefreshToken
    ) {
      await this.refreshAccount(id);
      const refreshed = await this.getAccountEntity(id);
      return this.tokenCrypto.decrypt(refreshed.encryptedAccessToken);
    }
    return this.tokenCrypto.decrypt(account.encryptedAccessToken);
  }

  async disconnect(id: number): Promise<ChannelAccountPublicDto> {
    const account = await this.accountRepo.findOne({ where: { id } });
    if (!account) {
      throw new NotFoundException(`Channel account #${id} not found`);
    }
    account.status = ChannelAccountStatus.DISCONNECTED;
    const saved = await this.accountRepo.save(account);
    return this.toPublicDto(saved);
  }
}
