import 'dotenv/config';
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesModule } from './roles/roles.module';
import { PermissionsModule } from './permissions/permissions.module';
import { ProductsModule } from './products/products.module';
import { ChannelsModule } from './channels/channels.module';
import { AiAgentModule } from './ai-agent/ai-agent.module';
import { MediaModule } from './media/media.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    ...(process.env.REDIS_ENABLED === 'true'
      ? [
          BullModule.forRootAsync({
            useFactory: (configService: ConfigService) => ({
              connection: {
                host: configService.get<string>('REDIS_HOST', 'localhost'),
                port: Number(configService.get<string>('REDIS_PORT', '6379')),
                password: configService.get<string>('REDIS_PASSWORD') || undefined,
              },
            }),
            inject: [ConfigService],
          }),
        ]
      : []),
    TypeOrmModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        const nodeEnv = configService.get<string>('NODE_ENV', 'development');
        const allowSync =
          (nodeEnv === 'development' || nodeEnv === 'local') &&
          configService.get<string>('MYSQL_SYNCHRONIZE') === 'true';

        return {
          type: 'mysql',
          host: configService.getOrThrow('MYSQL_HOST'),
          port: configService.getOrThrow('MYSQL_PORT'),
          username: configService.getOrThrow('MYSQL_USERNAME'),
          password: configService.getOrThrow('MYSQL_PASSWORD'),
          database: configService.getOrThrow('MYSQL_DATABASE'),
          autoLoadEntities: true,
          synchronize: allowSync,
          migrationsRun: true, // Automatically runs pending migrations on app startup
          migrations: ['dist/migrations/*.js'], // Path to compiled migration files
          entities: ['dist/**/*.entity.js'],
        };
      },
      inject: [ConfigService],
    }),
    UsersModule,
    AuthModule,
    RolesModule,
    PermissionsModule,
    ProductsModule,
    ChannelsModule,
    AiAgentModule,
    MediaModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
