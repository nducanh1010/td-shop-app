import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import jwt from 'jsonwebtoken';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { vi } from 'vitest';
import { AiRecipesController } from '../src/ai-agent/ai-recipes.controller';
import { AiRecipesService } from '../src/ai-agent/ai-recipes.service';
import { AiRecipe } from '../src/ai-agent/entities/ai-recipe.entity';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';

class TestJwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: 'test-secret',
    });
  }

  validate(payload: { sub: number; email: string }) {
    return { userId: payload.sub, email: payload.email };
  }
}

describe('AI Agent Recipes CRUD (e2e)', () => {
  let app: INestApplication;
  let token: string;
  let recipeStore: AiRecipe[] = [];
  let seq = 1;

  const mockRecipeRepo = {
    create: (data: Partial<AiRecipe>) => ({ ...data }) as AiRecipe,
    save: vi.fn(async (entity: AiRecipe) => {
      if (!entity.id) {
        entity.id = seq++;
        entity.createdAt = new Date();
      }
      entity.updatedAt = new Date();
      const idx = recipeStore.findIndex((r) => r.id === entity.id);
      if (idx >= 0) {
        recipeStore[idx] = entity;
      } else {
        recipeStore.push(entity);
      }
      return entity;
    }),
    find: vi.fn(async ({ where }: { where?: { isDefault?: boolean } } = {}) => {
      if (where?.isDefault !== undefined) {
        return recipeStore.filter((r) => r.isDefault === where.isDefault);
      }
      return [...recipeStore].sort(
        (a, b) => Number(b.isDefault) - Number(a.isDefault) || b.id - a.id,
      );
    }),
    findOne: vi.fn(
      async ({ where }: { where: { id: number } }) =>
        recipeStore.find((r) => r.id === where.id) ?? null,
    ),
    remove: vi.fn(async (entity: AiRecipe) => {
      recipeStore = recipeStore.filter((r) => r.id !== entity.id);
      return entity;
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
      controllers: [AiRecipesController],
      providers: [
        TestJwtStrategy,
        AiRecipesService,
        { provide: getRepositoryToken(AiRecipe), useValue: mockRecipeRepo },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    const reflector = app.get(Reflector);
    app.useGlobalGuards(new JwtAuthGuard(reflector));
    app.useGlobalInterceptors(new TransformInterceptor(reflector));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    token = jwt.sign({ sub: 1, email: 'admin@tdshop.vn' }, 'test-secret', {
      expiresIn: '1h',
    });
  });

  beforeEach(() => {
    recipeStore = [];
    seq = 1;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('creates, lists, updates default flag exclusively, and deletes AI recipes', async () => {
    const r1 = await request(app.getHttpServer())
      .post('/ai-agent/recipes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Gia dụng Shopee + Video',
        nodes: [{ id: 'input', type: 'flowCard' }],
        edges: [{ id: 'e1', source: 'input', target: 'info' }],
        selectedSkills: ['product-direction', 'shopee-tiktok-seo'],
        enableVideo: true,
        isDefault: true,
      })
      .expect(201);

    expect(r1.body.data.isDefault).toBe(true);
    expect(r1.body.data.enableVideo).toBe(true);

    const r2 = await request(app.getHttpServer())
      .post('/ai-agent/recipes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'TikTok Shop Nhanh',
        nodes: [{ id: 'input', type: 'flowCard' }],
        edges: [],
        selectedSkills: ['product-direction'],
        enableVideo: false,
        isDefault: true,
      })
      .expect(201);

    expect(r2.body.data.isDefault).toBe(true);

    const listRes = await request(app.getHttpServer())
      .get('/ai-agent/recipes')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(2);
    const first = listRes.body.data.find((x: AiRecipe) => x.id === r1.body.data.id);
    expect(first.isDefault).toBe(false);

    await request(app.getHttpServer())
      .delete(`/ai-agent/recipes/${r1.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(recipeStore).toHaveLength(1);
  });
});
