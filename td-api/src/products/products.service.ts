import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateProductDto, PresignUploadDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product, ProductCondition } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { StorageService } from 'src/storage/storage.service';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductVariant)
    private readonly variantRepo: Repository<ProductVariant>,
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
  ) {}

  private toSlug(input: string): string {
    return input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 220);
  }

  async create(dto: CreateProductDto): Promise<Product> {
    const slug =
      dto.slug?.trim() || `${this.toSlug(dto.name)}-${Date.now().toString(36)}`;

    const existingSlug = await this.productRepo.findOne({ where: { slug } });
    if (existingSlug) {
      throw new ConflictException(`Product slug "${slug}" already exists`);
    }

    return this.dataSource.transaction(async (manager) => {
      const product = manager.create(Product, {
        name: dto.name,
        slug,
        description: dto.description ?? null,
        condition: dto.condition ?? ProductCondition.NEW,
        brandName: dto.brandName ?? null,
        images: dto.images ?? [],
        weightKg: dto.weightKg ?? 0.5,
        lengthCm: dto.lengthCm ?? 10,
        widthCm: dto.widthCm ?? 10,
        heightCm: dto.heightCm ?? 10,
        productContext: dto.productContext ?? null,
        publishToWeb: dto.publishToWeb ?? false,
        variants: dto.variants.map((v) =>
          manager.create(ProductVariant, {
            sku: v.sku,
            title: v.title,
            price: v.price,
            stock: v.stock,
            attributes: v.attributes ?? null,
          }),
        ),
      });

      return manager.save(Product, product);
    });
  }

  async findAll(filters?: {
    search?: string;
    publishToWeb?: boolean;
  }): Promise<Product[]> {
    const qb = this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.variants', 'variants')
      .orderBy('product.createdAt', 'DESC');

    if (typeof filters?.publishToWeb === 'boolean') {
      qb.andWhere('product.publishToWeb = :publishToWeb', {
        publishToWeb: filters.publishToWeb,
      });
    }

    if (filters?.search?.trim()) {
      const term = `%${filters.search.trim()}%`;
      qb.andWhere(
        '(product.name LIKE :term OR product.brandName LIKE :term OR variants.sku LIKE :term)',
        { term },
      );
    }

    return qb.getMany();
  }

  async findPublic(): Promise<Product[]> {
    return this.findAll({ publishToWeb: true });
  }

  async findOne(id: number): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { id },
      relations: ['variants'],
    });
    if (!product) {
      throw new NotFoundException(`Product #${id} not found`);
    }
    return product;
  }

  async update(id: number, dto: UpdateProductDto): Promise<Product> {
    const existing = await this.findOne(id);

    return this.dataSource.transaction(async (manager) => {
      if (dto.name !== undefined) existing.name = dto.name;
      if (dto.slug !== undefined) existing.slug = dto.slug;
      if (dto.description !== undefined) existing.description = dto.description;
      if (dto.condition !== undefined) existing.condition = dto.condition;
      if (dto.brandName !== undefined) existing.brandName = dto.brandName;
      if (dto.images !== undefined) existing.images = dto.images;
      if (dto.weightKg !== undefined) existing.weightKg = dto.weightKg;
      if (dto.lengthCm !== undefined) existing.lengthCm = dto.lengthCm;
      if (dto.widthCm !== undefined) existing.widthCm = dto.widthCm;
      if (dto.heightCm !== undefined) existing.heightCm = dto.heightCm;
      if (dto.productContext !== undefined)
        existing.productContext = dto.productContext;
      if (dto.publishToWeb !== undefined)
        existing.publishToWeb = dto.publishToWeb;

      if (dto.variants) {
        await manager.delete(ProductVariant, { productId: id });
        existing.variants = dto.variants.map((v) =>
          manager.create(ProductVariant, {
            productId: id,
            sku: v.sku,
            title: v.title,
            price: v.price,
            stock: v.stock,
            attributes: v.attributes ?? null,
          }),
        );
      }

      return manager.save(Product, existing);
    });
  }

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const existing = await this.findOne(id);
    await this.productRepo.softRemove(existing);
    return { deleted: true, id };
  }

  async createPresignedUploadUrl(dto: PresignUploadDto) {
    return this.storageService.createPresignedUploadUrl({
      fileName: dto.fileName,
      contentType: dto.contentType,
      folder: dto.folder ?? 'products',
    });
  }
}
