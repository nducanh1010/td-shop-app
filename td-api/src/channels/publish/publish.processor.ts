import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PUBLISH_QUEUE, PublishService } from './publish.service';

@Processor(PUBLISH_QUEUE)
export class PublishProcessor extends WorkerHost {
  private readonly logger = new Logger(PublishProcessor.name);

  constructor(private readonly publishService: PublishService) {
    super();
  }

  async process(job: Job<{ jobId: number }>): Promise<unknown> {
    this.logger.log(`Executing publish job #${job.data.jobId}`);
    return this.publishService.executePublishJob(job.data.jobId);
  }
}
