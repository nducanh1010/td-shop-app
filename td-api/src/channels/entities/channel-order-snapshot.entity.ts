import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ChannelAccount, ChannelType } from './channel-account.entity';

@Entity('channel_order_snapshots')
@Index(['channelAccountId', 'snapshotDate'], { unique: true })
export class ChannelOrderSnapshot {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'channel_account_id' })
  channelAccountId: number;

  @ManyToOne(() => ChannelAccount, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'channel_account_id' })
  channelAccount: ChannelAccount;

  @Column({ name: 'channel_type', type: 'enum', enum: ChannelType })
  channelType: ChannelType;

  @Column({ name: 'snapshot_date', type: 'date' })
  snapshotDate: string;

  @Column({ name: 'order_count', type: 'int', default: 0 })
  orderCount: number;

  @Column({
    name: 'gross_revenue',
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
  })
  grossRevenue: number;

  @Column({ length: 10, default: 'VND' })
  currency: string;

  @Column({ name: 'synced_at', type: 'datetime' })
  syncedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
