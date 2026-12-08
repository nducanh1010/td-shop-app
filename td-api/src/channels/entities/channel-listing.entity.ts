import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChannelType } from './channel-account.entity';

export enum ChannelListingStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  FAILED = 'failed',
}

@Entity('channel_listings')
@Index(['channelAccountId', 'remoteItemId'], { unique: true })
export class ChannelListing {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'product_id' })
  productId: number;

  @Column({ name: 'channel_account_id' })
  channelAccountId: number;

  @Column({ name: 'channel_type', type: 'enum', enum: ChannelType })
  channelType: ChannelType;

  @Column({ name: 'remote_item_id', length: 120, nullable: true })
  remoteItemId: string | null;

  @Column({ name: 'remote_category_id', length: 120, nullable: true })
  remoteCategoryId: string | null;

  @Column({
    name: 'sync_status',
    type: 'enum',
    enum: ChannelListingStatus,
    default: ChannelListingStatus.DRAFT,
  })
  syncStatus: ChannelListingStatus;

  @Column({ name: 'sync_stock_enabled', default: true })
  syncStockEnabled: boolean;

  @Column({ name: 'channel_attributes', type: 'json', nullable: true })
  channelAttributes: unknown[] | null;

  @Column({ name: 'channel_logistics', type: 'json', nullable: true })
  channelLogistics: unknown[] | null;

  @Column({ name: 'remote_media_map', type: 'json', nullable: true })
  remoteMediaMap: Record<string, string> | null;

  @Column({ name: 'draft_payload', type: 'json', nullable: true })
  draftPayload: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
