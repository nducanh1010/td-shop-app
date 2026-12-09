import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipCheckPermission } from 'src/decorator/customize';
import { PreparePublishDto, UpdateDraftPayloadDto } from './publish.dto';
import { PublishService } from './publish.service';

@ApiTags('Publish')
@Controller('publish')
export class PublishController {
  constructor(private readonly publishService: PublishService) {}

  @Post('prepare')
  @SkipCheckPermission()
  prepare(@Body() dto: PreparePublishDto) {
    return this.publishService.prepareDraft(
      dto.productId,
      dto.channelAccountId,
    );
  }

  @Patch('listings/:listingId/payload')
  @SkipCheckPermission()
  updatePayload(
    @Param('listingId', ParseIntPipe) listingId: number,
    @Body() dto: UpdateDraftPayloadDto,
  ) {
    return this.publishService.updateDraftPayload(listingId, dto.draftPayload);
  }

  @Post('listings/:listingId/submit')
  @SkipCheckPermission()
  submit(@Param('listingId', ParseIntPipe) listingId: number) {
    return this.publishService.submitListing(listingId);
  }

  @Post('jobs/:jobId/retry')
  @SkipCheckPermission()
  retry(@Param('jobId', ParseIntPipe) jobId: number) {
    return this.publishService.retryJob(jobId);
  }

  @Get('jobs')
  @SkipCheckPermission()
  listJobs(@Query('productId') productId?: string) {
    const parsed = productId ? Number(productId) : undefined;
    return this.publishService.listJobs(
      parsed && !Number.isNaN(parsed) ? parsed : undefined,
    );
  }

  @Get('listings')
  @SkipCheckPermission()
  listListings(@Query('productId') productId?: string) {
    const parsed = productId ? Number(productId) : undefined;
    return this.publishService.listListings(
      parsed && !Number.isNaN(parsed) ? parsed : undefined,
    );
  }
}
