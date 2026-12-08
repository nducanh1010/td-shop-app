import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChannelType } from './channel-account.entity';

export enum TaxonomyItemType {
  CATEGORY = 'category',
  ATTRIBUTE = 'attribute',
  LOGISTIC = 'logistic',
  WAREHOUSE = 'warehouse',
}

@Entity('channel_taxonomy_cache')
@Index(
  ['channelAccountId', 'itemType', 'externalId'],
  { unique: true },
)
export class ChannelTaxonomyCache {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'channel_account_id' })
  channelAccountId: number;

  @Column({ name: 'channel_type', type: 'enum', enum: ChannelType })
  channelType: ChannelType;

  @Column({ name: 'item_type', type: 'enum', enum: TaxonomyItemType })
  itemType: TaxonomyItemType;

  @Column({ name: 'external_id', length: 120 })
  externalId: string;

  @Column({ name: 'parent_external_id', length: 120, nullable: true })
  parentExternalId: string | null;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'is_leaf', default: false })
  isLeaf: boolean;

  @Column({ type: 'json', nullable: true })
  payload: Record<string, unknown> | null;

  @Column({ name: 'synced_at', type: 'datetime' })
  syncedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
