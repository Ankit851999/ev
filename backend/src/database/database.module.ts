import { Module, Global } from '@nestjs/common';
import { Pool } from 'pg';
import { ConfigService } from '@nestjs/config';

// Injection Tokens
export const WRITE_POOL = 'WRITE_POOL';
export const READ_POOL = 'READ_POOL';

const dbProvider = {
  provide: WRITE_POOL,
  useFactory: (config: ConfigService) => {
    return new Pool({
      host: config.get('DB_WRITE_HOST'),
      user: config.get('DB_USER'),
      password: config.get('DB_PASSWORD'),
      database: config.get('DB_NAME'),
      port: 5432,
    });
  },
  inject: [ConfigService],
};

const readDbProvider = {
  provide: READ_POOL,
  useFactory: (config: ConfigService) => {
    return new Pool({
      host: config.get('DB_READ_HOST'), // Points to Replica
      user: config.get('DB_USER'),
      password: config.get('DB_PASSWORD'),
      database: config.get('DB_NAME'),
      port: 5432,
    });
  },
  inject: [ConfigService],
};

@Global()
@Module({
  providers: [dbProvider, readDbProvider],
  exports: [WRITE_POOL, READ_POOL],
})
export class DatabaseModule {}