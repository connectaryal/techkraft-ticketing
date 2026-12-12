import {
  INestApplication,
  StandardSchemaValidationPipe,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import type { AppEnvConfig } from './config/env.js';

export const API_GLOBAL_PREFIX = 'api';

export function configureApp(
  app: INestApplication,
  config: Pick<AppEnvConfig, 'webUrl'>,
): void {
  app.setGlobalPrefix(API_GLOBAL_PREFIX);

  // version
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.enableCors({
    origin: config.webUrl,
    credentials: true,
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
