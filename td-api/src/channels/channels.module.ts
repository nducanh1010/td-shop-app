import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';
import { DefaultOAuthProvider } from './default-oauth.provider';
import { ChannelAccount } from './entities/channel-account.entity';
import { OAUTH_PROVIDER_PORT } from './oauth-provider.port';
import { TokenCryptoService } from './token-crypto.service';

@Module({
  imports: [TypeOrmModule.forFeature([ChannelAccount])],
  controllers: [ChannelsController],
  providers: [
    ChannelsService,
    TokenCryptoService,
    {
      provide: OAUTH_PROVIDER_PORT,
      useClass: DefaultOAuthProvider,
    },
  ],
  exports: [ChannelsService, TokenCryptoService],
})
export class ChannelsModule {}
