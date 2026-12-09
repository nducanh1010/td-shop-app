import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Sse,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Observable } from 'rxjs';
import {
  PublishInstagramDto,
  PublishYoutubeDto,
  StartRenderDto,
  UpdateYoutubeMetadataDto,
} from './dto/media.dto';
import { HyperframesService } from './hyperframes.service';
import { MediaService } from './media.service';

@ApiTags('media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly hyperframesService: HyperframesService,
  ) {}

  @Post('render')
  startRender(@Body() dto: StartRenderDto) {
    return this.mediaService.startRender(dto);
  }

  @Sse('renders/:jobId/stream')
  streamRender(@Param('jobId') jobId: string): Observable<MessageEvent> {
    return this.hyperframesService.getStream(jobId);
  }

  @Get('renders/:jobId')
  getRenderStatus(@Param('jobId') jobId: string) {
    return this.hyperframesService.getJobStatus(jobId);
  }

  @Get('assets')
  listAssets(@Query('productId') productId?: string) {
    return this.mediaService.listAssets(
      productId ? Number(productId) : undefined,
    );
  }

  @Get('assets/:id')
  getAsset(@Param('id', ParseIntPipe) id: number) {
    return this.mediaService.getAsset(id);
  }

  @Post('assets/:id/approve')
  approveDraft(@Param('id', ParseIntPipe) id: number) {
    return this.mediaService.approveDraft(id);
  }

  @Patch('assets/:id/youtube-metadata')
  updateYoutubeMetadata(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateYoutubeMetadataDto,
  ) {
    return this.mediaService.updateYoutubeMetadata(id, dto);
  }

  @Post('assets/:id/publish/youtube')
  publishYoutube(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PublishYoutubeDto,
  ) {
    return this.mediaService.submitYoutubePublish(id, dto);
  }

  @Post('assets/:id/publish/instagram')
  publishInstagram(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PublishInstagramDto,
  ) {
    return this.mediaService.submitInstagramPublish(id, dto);
  }
}
