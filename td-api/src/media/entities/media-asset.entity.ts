import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Product } from 'src/products/entities/product.entity';

export enum MediaAssetStatus {
  DRAFT = 'draft',
  READY = 'ready',
  PUBLISHED = 'published',
  FAILED = 'failed',
}

@Entity('media_assets')
export class MediaAsset {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ length: 255 })
  title: string;

  @Column({
    type: 'enum',
    enum: MediaAssetStatus,
    default: MediaAssetStatus.DRAFT,
  })
  status: MediaAssetStatus;

  @Column({ length: 60, default: 'hyperframes' })
  provider: string;

  @Column({ name: 'external_preview_url', type: 'text', nullable: true })
  externalPreviewUrl: string | null;

  @Column({ name: 'expires_at', type: 'datetime', nullable: true })
  expiresAt: Date | null;

  @Column({ name: 'r2_key', length: 500, nullable: true })
  r2Key: string | null;

  @Column({ name: 'r2_public_url', type: 'text', nullable: true })
  r2PublicUrl: string | null;

  @Column({ name: 'prompt_context', type: 'json', nullable: true })
  promptContext: Record<string, unknown> | null;

  @Column({ name: 'youtube_metadata', type: 'json', nullable: true })
  youtubeMetadata: Record<string, unknown> | null;

  @Column({ name: 'remote_video_id', length: 120, nullable: true })
  remoteVideoId: string | null;

  @Column({ name: 'remote_video_url', type: 'text', nullable: true })
  remoteVideoUrl: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
