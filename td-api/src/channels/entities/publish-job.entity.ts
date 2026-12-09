import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChannelType } from './channel-account.entity';

export enum PublishJobStatus {
  DRAFT = 'draft',
  VALIDATING = 'validating',
  PENDING_APPROVAL = 'pending_approval',
  QUEUED = 'queued',
  PUBLISHING = 'publishing',
  PUBLISHED = 'published',
  FAILED = 'failed',
}

@Entity('publish_jobs')
export class PublishJob {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'channel_listing_id' })
  channelListingId: number;

  @Column({ name: 'product_id' })
  productId: number;

  @Column({ name: 'channel_account_id' })
  channelAccountId: number;

  @Column({ name: 'channel_type', type: 'enum', enum: ChannelType })
  channelType: ChannelType;

  @Column({
    type: 'enum',
    enum: PublishJobStatus,
    default: PublishJobStatus.DRAFT,
  })
  status: PublishJobStatus;

  @Column({ name: 'sanitized_request', type: 'json', nullable: true })
  sanitizedRequest: Record<string, unknown> | null;

  @Column({ name: 'sanitized_response', type: 'json', nullable: true })
  sanitizedResponse: Record<string, unknown> | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
