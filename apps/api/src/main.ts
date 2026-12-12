import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { API_GLOBAL_PREFIX, configureApp } from './app.setup.js';
import { getEnvConfig } from './config/env.js';

async function bootstrap() {
  const config = getEnvConfig();
  const app = await NestFactory.create(AppModule);

  configureApp(app, config);

  await app.listen(config.port);

  const logger = new Logger('Bootstrap');
  logger.log(
    `TechKraft Ticketing API listening on http://localhost:${config.port}/${API_GLOBAL_PREFIX} (${config.nodeEnv})`,
  );
}

await bootstrap();
