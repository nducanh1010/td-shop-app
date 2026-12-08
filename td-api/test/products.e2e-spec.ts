import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';
import { ProductVariant } from '../src/products/entities/product-variant.entity';
import { Product, ProductCondition } from '../src/products/entities/product.entity';
import { ProductsController } from '../src/products/products.controller';
import { ProductsService } from '../src/products/products.service';
import { StorageService } from '../src/storage/storage.service';

class TestJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: 'test-secret',
    });
  }

  validate(payload: unknown) {
    return payload;
  }
}

describe('Products & R2 Presign (e2e)', () => {
  let app: INestApplication;
  let token: string;
  const storedProducts: Product[] = [];

  const mockProductRepo = {
    findOne: vi.fn(async ({ where }: { where: { id?: number; slug?: string } }) => {
      if (where.id !== undefined) {
        return storedProducts.find((p) => p.id === where.id) ?? null;
      }
      if (where.slug !== undefined) {
        return storedProducts.find((p) => p.slug === where.slug) ?? null;
      }
      return null;
    }),
    createQueryBuilder: vi.fn(() => {
      let filterPublish: boolean | undefined;
      const qb = {
        leftJoinAndSelect: () => qb,
        orderBy: () => qb,
        andWhere: (sql: string, params: Record<string, unknown>) => {
          if (sql.includes('publishToWeb')) {
            filterPublish = params.publishToWeb as boolean;
          }
          return qb;
        },
        getMany: async () =>
          typeof filterPublish === 'boolean'
            ? storedProducts.filter((p) => p.publishToWeb === filterPublish)
            : storedProducts,
      };
      return qb;
    }),
    softRemove: vi.fn(async (entity: Product) => {
      const idx = storedProducts.findIndex((p) => p.id === entity.id);
      if (idx >= 0) storedProducts.splice(idx, 1);
      return entity;
    }),
  };

  const mockVariantRepo = {};

  const mockDataSource = {
    transaction: vi.fn(async (cb: (manager: unknown) => Promise<Product>) => {
      const manager = {
        create: (_entity: unknown, data: Record<string, unknown>) => ({ ...data }),
        save: async (_entity: unknown, product: Product) => {
          if (!product.id) {
            product.id = storedProducts.length + 1;
            storedProducts.push(product);
          }
          return product;
        },
        delete: async () => ({ affected: 1 }),
      };
      return cb(manager);
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [ProductsController],
      providers: [
        ProductsService,
        StorageService,
        TestJwtStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              const env: Record<string, string> = {
                R2_ACCOUNT_ID: 'demo-account',
                R2_ACCESS_KEY_ID: 'demo-key',
                R2_SECRET_ACCESS_KEY: 'demo-secret',
                R2_BUCKET_NAME: 'td-shop-dev',
                R2_PUBLIC_URL: 'https://cdn.example.com',
              };
              return env[key];
            },
          },
        },
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: getRepositoryToken(ProductVariant), useValue: mockVariantRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();

    token = jwt.sign({ id: 1, username: 'admin' }, 'test-secret');
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a canonical product with variants and rejects invalid variants', async () => {
    await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bad Product', variants: [] })
      .expect(400);

    const res = await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Noi Chien Khong Dau 5L',
        brandName: 'TD Home',
        condition: ProductCondition.NEW,
        publishToWeb: true,
        weightKg: 4.2,
        variants: [
          {
            sku: 'NCKD-5L-BLK',
            title: 'Den - 5L',
            price: 1290000,
            stock: 25,
          },
        ],
      })
      .expect(201);

    expect(res.body.data).toMatchObject({
      id: 1,
      name: 'Noi Chien Khong Dau 5L',
      publishToWeb: true,
    });
    expect(res.body.data.variants).toHaveLength(1);
  });

  it('serves only publishToWeb=true products on public storefront endpoint', async () => {
    await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Draft Hidden Kettle',
        publishToWeb: false,
        variants: [{ sku: 'KETTLE-01', title: '1.8L', price: 350000, stock: 10 }],
      })
      .expect(201);

    const publicRes = await request(app.getHttpServer())
      .get('/products/public')
      .expect(200);

    expect(publicRes.body.data).toHaveLength(1);
    expect(publicRes.body.data[0].name).toBe('Noi Chien Khong Dau 5L');
  });

  it('issues R2 presigned upload URL and rejects unsupported mime types', async () => {
    await request(app.getHttpServer())
      .post('/products/upload-url')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: 'script.exe', contentType: 'application/x-msdownload' })
      .expect(400);

    const okRes = await request(app.getHttpServer())
      .post('/products/upload-url')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: 'air-fryer.jpg', contentType: 'image/jpeg' })
      .expect(201);

    expect(okRes.body.data.uploadUrl).toContain('r2.cloudflarestorage.com');
    expect(okRes.body.data.publicUrl).toContain('https://cdn.example.com/products/');
  });
});
