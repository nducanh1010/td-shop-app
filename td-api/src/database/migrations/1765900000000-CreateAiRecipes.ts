import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAiRecipes1765900000000 implements MigrationInterface {
  name = 'CreateAiRecipes1765900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`ai_recipes\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`name\` varchar(160) NOT NULL,
        \`description\` text NULL,
        \`nodes\` json NOT NULL,
        \`edges\` json NOT NULL,
        \`selected_skills\` json NOT NULL,
        \`enable_video\` tinyint NOT NULL DEFAULT 0,
        \`is_default\` tinyint NOT NULL DEFAULT 0,
        \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        PRIMARY KEY (\`id\`)
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS \`ai_recipes\``);
  }
}
