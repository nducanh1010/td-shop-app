import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CHANNEL_SYNC_QUEUE, ChannelSyncService } from './channel-sync.service';

@Processor(CHANNEL_SYNC_QUEUE)
export class ChannelSyncProcessor extends WorkerHost {
  private readonly logger = new Logger(ChannelSyncProcessor.name);

  constructor(private readonly syncService: ChannelSyncService) {
    super();
  }

  async process(job: Job<{ accountId: number }>): Promise<unknown> {
    this.logger.log(
      `Processing job ${job.name} (#${job.id}) for account #${job.data.accountId}`,
    );

    if (job.name === 'sync-taxonomy') {
      return this.syncService.syncTaxonomy(job.data.accountId);
    }

    if (job.name === 'import-listings') {
      return this.syncService.importLegacyListings(job.data.accountId);
    }

    this.logger.warn(`Unknown job name: ${job.name}`);
    return null;
  }
}
