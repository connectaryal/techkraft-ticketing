import {
  INestApplication,
  StandardSchemaValidationPipe,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { createMutationRateLimitMiddleware } from './common/middleware/rate-limit.middleware.js';
import { createSecurityAndCorrelationMiddleware } from './common/middleware/security-and-correlation.middleware.js';
import type { AppEnvConfig } from './config/env.js';

export const API_GLOBAL_PREFIX = 'api';

export function configureApp(
  app: INestApplication,
  config: Pick<AppEnvConfig, 'webUrl'> &
    Partial<
      Pick<
        AppEnvConfig,
        'nodeEnv' | 'rateLimitWindowMs' | 'rateLimitMaxRequests'
      >
    >,
): void {
  const expressApp = app as NestExpressApplication;
  if (typeof expressApp.disable === 'function') {
    expressApp.disable('x-powered-by');
  }
  if (typeof expressApp.useBodyParser === 'function') {
    expressApp.useBodyParser('json', { limit: '16kb' });
    expressApp.useBodyParser('urlencoded', {
      extended: false,
      limit: '16kb',
    });
  }

  const isProduction = config.nodeEnv === 'production';
  const isTest = config.nodeEnv === 'test' || process.env.NODE_ENV === 'test';
  const rateLimitEnabled =
    !isTest || process.env.ENABLE_RATE_LIMIT_IN_TEST === 'true';

  app.use(createSecurityAndCorrelationMiddleware(isProduction));
  app.use(
    createMutationRateLimitMiddleware({
      windowMs: config.rateLimitWindowMs ?? 60_000,
      maxRequests: config.rateLimitMaxRequests ?? 60,
      enabled: rateLimitEnabled,
    }),
  );

  app.setGlobalPrefix(API_GLOBAL_PREFIX);

  // version
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.enableCors({
    origin: config.webUrl,
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Accept',
      'Idempotency-Key',
      'X-Request-Id',
    ],
    exposedHeaders: [
      'X-Request-Id',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'Retry-After',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalPipes(new StandardSchemaValidationPipe());

  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();
}
