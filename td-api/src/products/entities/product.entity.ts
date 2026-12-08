import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ProductVariant } from './product-variant.entity';

export enum ProductCondition {
  NEW = 'NEW',
  USED = 'USED',
}

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 255, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({
    type: 'enum',
    enum: ProductCondition,
    default: ProductCondition.NEW,
  })
  condition: ProductCondition;

  @Column({ name: 'brand_name', length: 120, nullable: true })
  brandName: string | null;

  @Column({ type: 'json', nullable: true })
  images: string[] | null;

  @Column({ name: 'weight_kg', type: 'decimal', precision: 10, scale: 3, default: 0.5 })
  weightKg: number;

  @Column({ name: 'length_cm', type: 'int', default: 10 })
  lengthCm: number;

  @Column({ name: 'width_cm', type: 'int', default: 10 })
  widthCm: number;

  @Column({ name: 'height_cm', type: 'int', default: 10 })
  heightCm: number;

  @Column({ name: 'product_context', type: 'json', nullable: true })
  productContext: Record<string, unknown> | null;

  @Column({ name: 'publish_to_web', default: false })
  publishToWeb: boolean;

  @OneToMany(() => ProductVariant, (variant) => variant.product, {
    cascade: true,
  })
  variants: ProductVariant[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
