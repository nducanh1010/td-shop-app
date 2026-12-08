import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateChannelAccounts1765300000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'channel_accounts',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'channel_type',
            type: 'enum',
            enum: ['shopee', 'tiktok', 'youtube', 'instagram'],
          },
          { name: 'external_account_id', type: 'varchar', length: '120' },
          { name: 'account_name', type: 'varchar', length: '255' },
          {
            name: 'status',
            type: 'enum',
            enum: ['connected', 'expired', 'disconnected'],
            default: "'connected'",
          },
          { name: 'encrypted_access_token', type: 'text' },
          {
            name: 'encrypted_refresh_token',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'access_token_expires_at',
            type: 'datetime',
            isNullable: true,
          },
          {
            name: 'refresh_token_expires_at',
            type: 'datetime',
            isNullable: true,
          },
          { name: 'metadata', type: 'json', isNullable: true },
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
      'channel_accounts',
      new TableIndex({
        name: 'IDX_channel_accounts_type_external',
        columnNames: ['channel_type', 'external_account_id'],
        isUnique: true,
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('channel_accounts', true);
  }
}
