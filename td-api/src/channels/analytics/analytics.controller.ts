import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ChannelType } from '../entities/channel-account.entity';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Post('sync')
  sync(
    @Body()
    body?: {
      days?: number;
      channelAccountId?: number;
      asyncQueue?: boolean;
    },
  ) {
    return this.analyticsService.triggerSync(body);
  }

  @Get('summary')
  getSummary(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('channelType') channelType?: ChannelType,
    @Query('channelAccountId') channelAccountId?: string,
  ) {
    return this.analyticsService.getDashboardSummary({
      from: from || undefined,
      to: to || undefined,
      channelType: channelType || undefined,
      channelAccountId: channelAccountId ? Number(channelAccountId) : undefined,
    });
  }
}
