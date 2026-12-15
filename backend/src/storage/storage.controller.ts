import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { StorageService } from './storage.service';
import { MAX_FILE_SIZE } from './storage.utils';

@Controller()
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /** Cek status server (dipakai juga sebagai health check di Render). */
  @Get('health')
  health() {
    return { status: 'ok', driver: this.storage.driverName, time: new Date().toISOString() };
  }

  // ===== BUCKET =====
  @Get('buckets')
  listBuckets() {
    return this.storage.listBuckets();
  }

  @Post('buckets')
  createBucket(@Body() body: { name: string; description?: string }) {
    return this.storage.createBucket(body?.name, body?.description);
  }

  @Delete('buckets/:bucket')
  @HttpCode(204)
  async deleteBucket(@Param('bucket') bucket: string) {
    await this.storage.deleteBucket(bucket);
  }

  // ===== ISI BUCKET (folder + file) =====
  @Get('buckets/:bucket/objects')
  list(@Param('bucket') bucket: string, @Query('path') path?: string) {
    return this.storage.list(bucket, path);
  }

  // ===== FOLDER =====
  @Post('buckets/:bucket/folders')
  createFolder(@Param('bucket') bucket: string, @Body() body: { path: string }) {
    return this.storage.createFolder(bucket, body?.path);
  }

  @Delete('buckets/:bucket/folders')
  @HttpCode(204)
  async deleteFolder(@Param('bucket') bucket: string, @Query('path') path: string) {
    await this.storage.deleteFolder(bucket, path);
  }

  // ===== FILE =====
  @Post('buckets/:bucket/upload')
  @UseInterceptors(
    FilesInterceptor('files', 20, { storage: memoryStorage(), limits: { fileSize: MAX_FILE_SIZE } }),
  )
  upload(
    @Param('bucket') bucket: string,
    @Body('path') path: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.storage.upload(bucket, path, files);
  }

  @Delete('buckets/:bucket/files')
  @HttpCode(204)
  async deleteFile(@Param('bucket') bucket: string, @Query('path') path: string) {
    await this.storage.deleteFile(bucket, path);
  }

  /** Membuka/mengunduh file. Driver Supabase -> redirect ke URL publik; driver lokal -> stream file. */
  @Get('buckets/:bucket/download')
  async download(
    @Param('bucket') bucket: string,
    @Query('path') path: string,
    @Query('dl') dl: string | undefined,
    @Res() res: Response,
  ) {
    const pub = this.storage.publicUrl(bucket, path);
    if (pub) return res.redirect(dl ? `${pub}?download=` : pub);
    const { buffer, mimeType } = await this.storage.readFile(bucket, path);
    const name = path.split('/').pop() ?? 'file';
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `${dl ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(name)}`,
    );
    res.send(buffer);
  }

  // ===== PENCARIAN =====
  @Get('search')
  search(@Query('q') q: string, @Query('bucket') bucket?: string, @Query('type') type?: string) {
    return this.storage.search(q, bucket || undefined, type || undefined);
  }
}
