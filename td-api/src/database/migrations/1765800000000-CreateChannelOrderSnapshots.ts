import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateChannelOrderSnapshots1765800000000
  implements MigrationInterface
{
  name = 'CreateChannelOrderSnapshots1765800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`channel_order_snapshots\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`channel_account_id\` int NOT NULL,
        \`channel_type\` enum('shopee','tiktok','youtube','instagram') NOT NULL,
        \`snapshot_date\` date NOT NULL,
        \`order_count\` int NOT NULL DEFAULT 0,
        \`gross_revenue\` decimal(14,2) NOT NULL DEFAULT 0.00,
        \`currency\` varchar(10) NOT NULL DEFAULT 'VND',
        \`synced_at\` datetime NOT NULL,
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`),
        UNIQUE INDEX \`IDX_channel_order_snapshots_account_date\` (\`channel_account_id\`, \`snapshot_date\`),
        CONSTRAINT \`FK_channel_order_snapshots_account\` FOREIGN KEY (\`channel_account_id\`) REFERENCES \`channel_accounts\`(\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TABLE IF EXISTS \`channel_order_snapshots\``,
    );
  }
}
