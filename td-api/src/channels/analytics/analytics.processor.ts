import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ANALYTICS_SYNC_QUEUE, AnalyticsService } from './analytics.service';

@Processor(ANALYTICS_SYNC_QUEUE)
export class AnalyticsProcessor extends WorkerHost {
  constructor(private readonly analyticsService: AnalyticsService) {
    super();
  }

  async process(
    job: Job<{ accountId: number; days?: number }>,
  ): Promise<void> {
    await this.analyticsService.syncAccountSnapshots(
      job.data.accountId,
      job.data.days ?? 7,
    );
  }
}
