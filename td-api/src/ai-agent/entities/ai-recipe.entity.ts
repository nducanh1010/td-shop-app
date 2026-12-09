import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('ai_recipes')
export class AiRecipe {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 160 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'json' })
  nodes: Array<Record<string, unknown>>;

  @Column({ type: 'json' })
  edges: Array<Record<string, unknown>>;

  @Column({ name: 'selected_skills', type: 'json' })
  selectedSkills: string[];

  @Column({ name: 'enable_video', default: false })
  enableVideo: boolean;

  @Column({ name: 'is_default', default: false })
  isDefault: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
