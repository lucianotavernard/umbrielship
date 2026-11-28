import { mkdirSync } from 'fs';
import { join } from 'path';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';

import { ConfigService } from '@/package/shared/module/config/config.service.js';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const uploadsRoot = join(process.cwd(), 'uploads');
  const serviceImagesDir = join(uploadsRoot, 'work-order-service-images');
  mkdirSync(serviceImagesDir, { recursive: true });

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // On SIGTERM, the delivery worker finishes its job and the mailer closes before the process ends.
  app.enableShutdownHooks();
  app.enableCors();

  app.useStaticAssets(uploadsRoot, { prefix: '/uploads' });

  const configService = app.get<ConfigService>(ConfigService);
  const port = configService.get('port');

  await app.listen(port);

  Logger.log(`Server is running on port ${port}`);
}

void bootstrap();
