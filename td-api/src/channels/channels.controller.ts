import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipCheckPermission } from 'src/decorator/customize';
import { ChannelsService } from './channels.service';
import { CreateOAuthUrlDto, OAuthCallbackDto } from './dto/channel-oauth.dto';
import { ChannelType } from './entities/channel-account.entity';

@ApiTags('Channels')
@Controller('channels')
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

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

  @Delete(':id')
  @SkipCheckPermission()
  disconnect(@Param('id', ParseIntPipe) id: number) {
    return this.channelsService.disconnect(id);
  }
}
