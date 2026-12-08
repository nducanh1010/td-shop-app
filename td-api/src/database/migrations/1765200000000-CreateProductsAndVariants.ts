import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class CreateProductsAndVariants1765200000000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'products',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'name', type: 'varchar', length: '255' },
          { name: 'slug', type: 'varchar', length: '255', isUnique: true },
          { name: 'description', type: 'text', isNullable: true },
          {
            name: 'condition',
            type: 'enum',
            enum: ['NEW', 'USED'],
            default: "'NEW'",
          },
          { name: 'brand_name', type: 'varchar', length: '120', isNullable: true },
          { name: 'images', type: 'json', isNullable: true },
          {
            name: 'weight_kg',
            type: 'decimal',
            precision: 10,
            scale: 3,
            default: 0.5,
          },
          { name: 'length_cm', type: 'int', default: 10 },
          { name: 'width_cm', type: 'int', default: 10 },
          { name: 'height_cm', type: 'int', default: 10 },
          { name: 'product_context', type: 'json', isNullable: true },
          { name: 'publish_to_web', type: 'boolean', default: false },
          { name: 'created_at', type: 'datetime(6)', default: 'CURRENT_TIMESTAMP(6)' },
          {
            name: 'updated_at',
            type: 'datetime(6)',
            default: 'CURRENT_TIMESTAMP(6)',
            onUpdate: 'CURRENT_TIMESTAMP(6)',
          },
          { name: 'deleted_at', type: 'datetime(6)', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createTable(
      new Table({
        name: 'product_variants',
        columns: [
          {
            name: 'id',
            type: 'int',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'product_id', type: 'int' },
          { name: 'sku', type: 'varchar', length: '100', isUnique: true },
          { name: 'title', type: 'varchar', length: '150' },
          { name: 'price', type: 'decimal', precision: 12, scale: 2 },
          { name: 'stock', type: 'int', default: 0 },
          { name: 'attributes', type: 'json', isNullable: true },
          { name: 'created_at', type: 'datetime(6)', default: 'CURRENT_TIMESTAMP(6)' },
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

    await queryRunner.createForeignKey(
      'product_variants',
      new TableForeignKey({
        columnNames: ['product_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'products',
        onDelete: 'CASCADE',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('product_variants', true);
    await queryRunner.dropTable('products', true);
  }
}
