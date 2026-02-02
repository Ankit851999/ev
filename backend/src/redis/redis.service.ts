import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: RedisClientType;
  private readonly logger = new Logger(RedisService.name);

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.client = createClient({
      socket: {
        host: this.configService.get('REDIS_HOST'),
        port: Number(this.configService.get('REDIS_PORT')),
      },
    });

    this.client.on('error', (err) => this.logger.error('Redis Client Error', err));

    await this.client.connect();
    this.logger.log('Connected to Redis');
  }

  async onModuleDestroy() {
    await this.client.disconnect();
  }

  // Generic Set with Expiry (TTL)
  async set(key: string, value: any, ttlSeconds = 3600) {
    await this.client.set(key, JSON.stringify(value), { EX: ttlSeconds });
  }

  // Generic Get
  async get(key: string): Promise<any | null> {
    const data = await this.client.get(key);
    return data ? JSON.parse(data) : null;
  }
}