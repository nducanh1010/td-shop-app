import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreatePublishJobs1765600000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'publish_jobs',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'channel_listing_id', type: 'int' },
          { name: 'product_id', type: 'int' },
          { name: 'channel_account_id', type: 'int' },
          {
            name: 'channel_type',
            type: 'enum',
            enum: ['shopee', 'tiktok', 'youtube', 'instagram'],
          },
          {
            name: 'status',
            type: 'enum',
            enum: [
              'draft',
              'validating',
              'pending_approval',
              'queued',
              'publishing',
              'published',
              'failed',
            ],
            default: "'draft'",
          },
          { name: 'sanitized_request', type: 'json', isNullable: true },
          { name: 'sanitized_response', type: 'json', isNullable: true },
          { name: 'error_message', type: 'text', isNullable: true },
          { name: 'attempts', type: 'int', default: 0 },
          {
            name: 'created_at',
            type: 'datetime(6)',
            default: 'CURRENT_TIMESTAMP(6)',
          },
          {
            name: 'updated_at',
            type: 'datetime(6)',
            default: 'CURRENT_TIMESTAMP(6)',
            onUpdate: 'CURRENT_TIMESTAMP(6)',
          },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('publish_jobs', true);
  }
}
