import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateMediaAssets1765700000000 implements MigrationInterface {
  name = 'CreateMediaAssets1765700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`media_assets\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`product_id\` int NOT NULL,
        \`title\` varchar(255) NOT NULL,
        \`status\` enum('draft','ready','published','failed') NOT NULL DEFAULT 'draft',
        \`provider\` varchar(60) NOT NULL DEFAULT 'hyperframes',
        \`external_preview_url\` text NULL,
        \`expires_at\` datetime NULL,
        \`r2_key\` varchar(500) NULL,
        \`r2_public_url\` text NULL,
        \`prompt_context\` json NULL,
        \`youtube_metadata\` json NULL,
        \`remote_video_id\` varchar(120) NULL,
        \`remote_video_url\` text NULL,
        \`error_message\` text NULL,
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        CONSTRAINT \`FK_media_assets_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`media_assets\``);
  }
}
