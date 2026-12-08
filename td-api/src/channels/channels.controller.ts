import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipCheckPermission } from 'src/decorator/customize';
import { ChannelSyncService } from './channel-sync.service';
import { ChannelsService } from './channels.service';
import { CreateOAuthUrlDto, OAuthCallbackDto } from './dto/channel-oauth.dto';
import { ChannelType } from './entities/channel-account.entity';
import { TaxonomyItemType } from './entities/channel-taxonomy-cache.entity';

@ApiTags('Channels')
@Controller('channels')
export class ChannelsController {
  constructor(
    private readonly channelsService: ChannelsService,
    private readonly syncService: ChannelSyncService,
  ) {}

  @Get()
  @SkipCheckPermission()
  findAll() {
    return this.channelsService.findAll();
  }

  @Post(':channelType/oauth-url')
  @SkipCheckPermission()
  createAuthUrl(
    @Param('channelType', new ParseEnumPipe(ChannelType))
    channelType: ChannelType,
    @Body() dto: CreateOAuthUrlDto,
  ) {
    return this.channelsService.createAuthUrl(channelType, dto.redirectUri);
  }

  @Post(':channelType/callback')
  @SkipCheckPermission()
  handleCallback(
    @Param('channelType', new ParseEnumPipe(ChannelType))
    channelType: ChannelType,
    @Body() dto: OAuthCallbackDto,
  ) {
    return this.channelsService.handleCallback(channelType, dto);
  }

  @Post(':id/refresh')
  @SkipCheckPermission()
  refresh(@Param('id', ParseIntPipe) id: number) {
    return this.channelsService.refreshAccount(id);
  }

  @Post(':id/sync-taxonomy')
  @SkipCheckPermission()
  syncTaxonomy(
    @Param('id', ParseIntPipe) id: number,
    @Query('async') asyncMode?: string,
  ) {
    if (asyncMode === 'true') {
      return this.syncService.enqueueTaxonomySync(id);
    }
    return this.syncService.syncTaxonomy(id);
  }

  @Post(':id/import-listings')
  @SkipCheckPermission()
  importListings(
    @Param('id', ParseIntPipe) id: number,
    @Query('async') asyncMode?: string,
  ) {
    if (asyncMode === 'true') {
      return this.syncService.enqueueLegacyImport(id);
    }
    return this.syncService.importLegacyListings(id);
  }

  @Get(':id/taxonomy')
  @SkipCheckPermission()
  getTaxonomy(
    @Param('id', ParseIntPipe) id: number,
    @Query('itemType') itemType?: TaxonomyItemType,
  ) {
    return this.syncService.getTaxonomy(id, itemType);
  }

  @Delete(':id')
  @SkipCheckPermission()
  disconnect(@Param('id', ParseIntPipe) id: number) {
    return this.channelsService.disconnect(id);
  }
}
