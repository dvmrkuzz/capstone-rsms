import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import type { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: true,
  });
  const config = app.get(ConfigService);
  const port = config.get<number>('port') ?? 3000;
  const nodeEnv = config.get<string>('nodeEnv');

  // Render puts one proxy in front of the app. Trusting exactly one hop makes
  // req.ip the real client address (taken from the header that proxy adds),
  // so rate limits apply per visitor instead of to everyone at once, and the
  // audit log records the visitor's IP. A client cannot spoof it by sending
  // its own X-Forwarded-For, because only the last hop is trusted.
  app.set('trust proxy', 1);

  // Raise body size limit so base64 announcement images fit (default is ~100KB)
  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ extended: true, limit: '5mb' }));

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const devOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
  ];
  const prodOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: nodeEnv === 'development' ? devOrigins : prodOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  await app.listen(port, '0.0.0.0');
  console.log(`RSMS backend running on port ${port} (${nodeEnv})`);
}
bootstrap().catch((err) => {
  console.error('RSMS backend failed to start', err);
  process.exit(1);
});