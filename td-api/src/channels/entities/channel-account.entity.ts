import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum ChannelType {
  SHOPEE = 'shopee',
  TIKTOK = 'tiktok',
  YOUTUBE = 'youtube',
  INSTAGRAM = 'instagram',
}

export enum ChannelAccountStatus {
  CONNECTED = 'connected',
  EXPIRED = 'expired',
  DISCONNECTED = 'disconnected',
}

@Entity('channel_accounts')
@Index(['channelType', 'externalAccountId'], { unique: true })
export class ChannelAccount {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'channel_type', type: 'enum', enum: ChannelType })
  channelType: ChannelType;

  @Column({ name: 'external_account_id', length: 120 })
  externalAccountId: string;

  @Column({ name: 'account_name', length: 255 })
  accountName: string;

  @Column({
    type: 'enum',
    enum: ChannelAccountStatus,
    default: ChannelAccountStatus.CONNECTED,
  })
  status: ChannelAccountStatus;

  @Column({ name: 'encrypted_access_token', type: 'text' })
  encryptedAccessToken: string;

  @Column({ name: 'encrypted_refresh_token', type: 'text', nullable: true })
  encryptedRefreshToken: string | null;

  @Column({ name: 'access_token_expires_at', type: 'datetime', nullable: true })
  accessTokenExpiresAt: Date | null;

  @Column({ name: 'refresh_token_expires_at', type: 'datetime', nullable: true })
  refreshTokenExpiresAt: Date | null;

  @Column({ type: 'json', nullable: true })
  metadata: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
