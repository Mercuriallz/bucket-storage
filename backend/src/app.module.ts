import { Logger, Module } from '@nestjs/common';
import * as path from 'path';
import { LocalStorageDriver } from './storage/local.driver';
import { StorageController } from './storage/storage.controller';
import { StorageService } from './storage/storage.service';
import { STORAGE_DRIVER, StorageDriver } from './storage/storage.types';
import { SupabaseStorageDriver } from './storage/supabase.driver';

/**
 * Memilih driver penyimpanan dari variabel lingkungan STORAGE_DRIVER:
 *  - "local"    (default) : simpan di folder ./storage-data
 *  - "supabase"           : simpan di Supabase Storage (butuh SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY)
 */
const storageDriverProvider = {
  provide: STORAGE_DRIVER,
  useFactory: async (): Promise<StorageDriver> => {
    const logger = new Logger('Storage');
    const kind = (process.env.STORAGE_DRIVER ?? 'local').toLowerCase();
    if (kind === 'supabase') {
      const url = process.env.SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !key) throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi untuk driver supabase.');
      logger.log(`Driver: Supabase Storage (${url})`);
      return new SupabaseStorageDriver(url, key);
    }
    const root = path.resolve(process.env.STORAGE_ROOT ?? './storage-data');
    const d = new LocalStorageDriver(root);
    await d.init();
    logger.log(`Driver: Local disk (${root})`);
    return d;
  },
};

@Module({
  controllers: [StorageController],
  providers: [storageDriverProvider, StorageService],
})
export class AppModule {}
