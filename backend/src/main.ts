import 'dotenv/config';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Semua endpoint diawali /api, mis. GET /api/buckets
  app.setGlobalPrefix('api');

  // CORS: izinkan frontend (Vercel / localhost) memanggil API ini.
  // CORS_ORIGIN boleh berisi beberapa origin dipisah koma, atau "*" untuk semua.
  const origins = (process.env.CORS_ORIGIN ?? '*').split(',').map((s) => s.trim());
  app.enableCors({ origin: origins.includes('*') ? true : origins });

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Bucket Storage API berjalan di http://localhost:${port}/api`, 'Bootstrap');
}
bootstrap();
