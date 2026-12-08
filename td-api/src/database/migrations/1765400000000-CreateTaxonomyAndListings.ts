import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateTaxonomyAndListings1765400000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'channel_taxonomy_cache',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'channel_account_id', type: 'int' },
          {
            name: 'channel_type',
            type: 'enum',
            enum: ['shopee', 'tiktok', 'youtube', 'instagram'],
          },
          {
            name: 'item_type',
            type: 'enum',
            enum: ['category', 'attribute', 'logistic', 'warehouse'],
          },
          { name: 'external_id', type: 'varchar', length: '120' },
          {
            name: 'parent_external_id',
            type: 'varchar',
            length: '120',
            isNullable: true,
          },
          { name: 'name', type: 'varchar', length: '255' },
          { name: 'is_leaf', type: 'boolean', default: false },
          { name: 'payload', type: 'json', isNullable: true },
          { name: 'synced_at', type: 'datetime' },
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

    await queryRunner.createIndex(
      'channel_taxonomy_cache',
      new TableIndex({
        name: 'IDX_taxonomy_account_type_ext',
        columnNames: ['channel_account_id', 'item_type', 'external_id'],
        isUnique: true,
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'channel_listings',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'product_id', type: 'int' },
          { name: 'channel_account_id', type: 'int' },
          {
            name: 'channel_type',
            type: 'enum',
            enum: ['shopee', 'tiktok', 'youtube', 'instagram'],
          },
          {
            name: 'remote_item_id',
            type: 'varchar',
            length: '120',
            isNullable: true,
          },
          {
            name: 'remote_category_id',
            type: 'varchar',
            length: '120',
            isNullable: true,
          },
          {
            name: 'sync_status',
            type: 'enum',
            enum: ['draft', 'published', 'failed'],
            default: "'draft'",
          },
          { name: 'sync_stock_enabled', type: 'boolean', default: true },
          { name: 'channel_attributes', type: 'json', isNullable: true },
          { name: 'channel_logistics', type: 'json', isNullable: true },
          { name: 'remote_media_map', type: 'json', isNullable: true },
          { name: 'draft_payload', type: 'json', isNullable: true },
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

    await queryRunner.createIndex(
      'channel_listings',
      new TableIndex({
        name: 'IDX_channel_listings_account_remote',
        columnNames: ['channel_account_id', 'remote_item_id'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('channel_listings', true);
    await queryRunner.dropTable('channel_taxonomy_cache', true);
  }
}
