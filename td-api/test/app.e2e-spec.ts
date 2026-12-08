import {
  Body,
  Controller,
  Get,
  INestApplication,
  Param,
  ParseIntPipe,
  Post,
  SetMetadata,
  ValidationPipe,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { IsInt, IsString, Min } from 'class-validator';
import { ExtractJwt, Strategy } from 'passport-jwt';
import request from 'supertest';
import { JwtAuthGuard } from '../src/auth/jwt-auth.guard';
import { AllExceptionsFilter } from '../src/core/http-exception.filter';
import { TransformInterceptor } from '../src/core/transform.interceptor';
import { IS_PUBLIC_KEY } from '../src/decorator/customize';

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

const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

class SampleDto {
  @IsString()
  name!: string;

  @IsInt()
  @Min(1)
  qty!: number;
}

@Controller('core-test')
class CoreTestController {
  @Public()
  @Get('health')
  health() {
    return { ok: true };
  }

  @Get('protected')
  protectedRoute() {
    return { secret: true };
  }

  @Public()
  @Get('items/:id')
  getItem(@Param('id', ParseIntPipe) id: number) {
    return { id, type: typeof id };
  }

  @Public()
  @Post('items')
  createItem(@Body() dto: SampleDto) {
    return dto;
  }

  @Public()
  @Get('boom')
  boom() {
    throw new Error('Unexpected failure');
  }
}

describe('td-api Core Hardening (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        PassportModule,
        ThrottlerModule.forRoot([
          {
            ttl: 60000,
            limit: 100,
          },
        ]),
      ],
      controllers: [CoreTestController],
      providers: [
        TestJwtStrategy,
        {
          provide: APP_GUARD,
          useClass: ThrottlerGuard,
        },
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
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows @Public() routes and wraps responses via TransformInterceptor', async () => {
    const res = await request(app.getHttpServer())
      .get('/core-test/health')
      .expect(200);

    expect(res.body).toEqual({
      statusCode: 200,
      message: '',
      data: { ok: true },
    });
  });

  it('rejects unauthenticated requests to protected routes with normalized 401 envelope', async () => {
    const res = await request(app.getHttpServer())
      .get('/core-test/protected')
      .expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      path: '/core-test/protected',
    });
    expect(res.body.timestamp).toBeDefined();
  });

  it('validates route params with ParseIntPipe', async () => {
    const okRes = await request(app.getHttpServer())
      .get('/core-test/items/42')
      .expect(200);
    expect(okRes.body.data).toEqual({ id: 42, type: 'number' });

    const badRes = await request(app.getHttpServer())
      .get('/core-test/items/not-a-number')
      .expect(400);
    expect(badRes.body.statusCode).toBe(400);
  });

  it('strips unknown properties and transforms DTO fields via ValidationPipe', async () => {
    const res = await request(app.getHttpServer())
      .post('/core-test/items')
      .send({ name: 'Kettle', qty: '3', extraField: 'should-be-stripped' })
      .expect(201);

    expect(res.body.data).toEqual({ name: 'Kettle', qty: 3 });
  });

  it('normalizes unexpected 500 errors through AllExceptionsFilter and defaults Accept-Language to vi', async () => {
    const viRes = await request(app.getHttpServer())
      .get('/core-test/boom')
      .expect(500);

    expect(viRes.headers['content-language']).toBe('vi');
    expect(viRes.body).toMatchObject({
      statusCode: 500,
      message: 'Lỗi hệ thống nội bộ',
      locale: 'vi',
      path: '/core-test/boom',
    });

    const enRes = await request(app.getHttpServer())
      .get('/core-test/boom')
      .set('Accept-Language', 'en-US')
      .expect(500);

    expect(enRes.headers['content-language']).toBe('en');
    expect(enRes.body).toMatchObject({
      statusCode: 500,
      message: 'Internal server error',
      locale: 'en',
      path: '/core-test/boom',
    });
  });
});
