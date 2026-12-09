import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { MediaService, YOUTUBE_PUBLISH_QUEUE } from './media.service';

@Processor(YOUTUBE_PUBLISH_QUEUE)
export class MediaProcessor extends WorkerHost {
  constructor(private readonly mediaService: MediaService) {
    super();
  }

  async process(
    job: Job<{ mediaAssetId: number; accountId: number }>,
  ): Promise<void> {
    await this.mediaService.executeYoutubePublish(
      job.data.mediaAssetId,
      job.data.accountId,
    );
  }
}
