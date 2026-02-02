import { Injectable, Inject, Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { WRITE_POOL } from '../database/database.module'; // Import token
import { RedisService } from '../redis/redis.service';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    @Inject(WRITE_POOL) private pool: Pool, // Inject Write Pool
    private redisService: RedisService,
  ) {}

  private generateShardKey(id: string, timestamp: Date): string {
    const datePart = timestamp.toISOString().split('T')[0];
    return `${id}_${datePart}`;
  }

  async handleTelemetry(data: any) {
    const ts = new Date(data.timestamp);

    // --- VEHICLE LOGIC ---
    if (data.vehicleId) {
      const shardKey = this.generateShardKey(data.vehicleId, ts);

      // 1. Write to Distributed Table (Primary DB)
      await this.pool.query(
        `INSERT INTO vehicle_stream (vehicle_id, ts, soc, kwh_delivered_dc, battery_temp, shard_key)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [data.vehicleId, ts, data.soc, data.kwhDeliveredDc, data.batteryTemp, shardKey],
      );

      // 2. Update 'Hot' Status in Redis (The Overkill Move)
      // We store the latest object directly in cache. 
      // This saves us a DB hit later.
      const hotData = {
        soc: data.soc,
        status: 'charging',
        last_updated: ts,
        temp: data.batteryTemp
      };
      
      const redisKey = `vehicle:status:${data.vehicleId}`;
      await this.redisService.set(redisKey, hotData, 86400); // 24h TTL
      
      this.logger.debug(`Cached status for ${data.vehicleId}`);
    }
    
    // ... Repeat for Meter logic ...
  }
}