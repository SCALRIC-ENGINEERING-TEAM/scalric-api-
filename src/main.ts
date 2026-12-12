import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { loadEnv } from './config/env.js';

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule);

  // Security headers, a versioned URL space, strict input validation, one error shape.
  app.use(helmet());
  app.setGlobalPrefix('v1');
  app.enableCors({
    origin: env.WEB_ORIGINS.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST'],
    maxAge: 600,
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  // Interactive API docs and the OpenAPI schema, never exposed in production.
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Scalric API')
      .setDescription('Backend for the Scalric website, admin and internal tools.')
      .setVersion('1')
      .build();
    SwaggerModule.setup('v1/docs', app, SwaggerModule.createDocument(app, config));
  }

  await app.listen(env.PORT);
}

void bootstrap();
