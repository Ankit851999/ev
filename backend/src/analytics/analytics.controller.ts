import { Controller, Get, Param, Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { READ_POOL } from '../database/database.module';
import { RedisService } from '../redis/redis.service';

@Controller('v1/analytics')
export class AnalyticsController {
  constructor(
    @Inject(READ_POOL) private readPool: Pool, // Reads from Replica!
    private redisService: RedisService,
  ) {}

  @Get('performance/:vehicleId')
  async performance(@Param('vehicleId') vehicleId: string) {
    
    // 1. Try to get Real-Time Status from Redis (Sub-millisecond latency)
    const hotData = await this.redisService.get(`vehicle:status:${vehicleId}`);

    // 2. Generate Shard Keys for the 24h window
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const shardKeyToday = `${vehicleId}_${now.toISOString().split('T')[0]}`;
    const shardKeyYesterday = `${vehicleId}_${yesterday.toISOString().split('T')[0]}`;

    // 2. Get Historical Aggregates from Citus Replica (Offloads the Primary)
    // Note: Replicas might have a slight replication lag (ms), which is acceptable for analytics.
    const { rows } = await this.readPool.query(
        `
        SELECT 
        COALESCE(SUM(kwh_delivered_dc), 0) AS total_dc_24h,
        AVG(soc) AS avg_soc_24h,
        COUNT(*) AS data_points
        FROM vehicle_stream
        WHERE shard_key IN ($1, $2)  -- Optimization: Limits search to specific Citus shards
        AND vehicle_id = $3        -- Precision within the shard
        AND ts >= NOW() - INTERVAL '24 hours'
        `,
        [shardKeyYesterday, shardKeyToday, vehicleId],
    );

    const historicalStats = rows[0];

    // 3. Merge Hot Data + Cold History
    return {
      source: {
        live: 'Redis Cache (Hot)',
        history: 'Citus Replica (Cold)',
      },
      current_status: hotData || 'Vehicle Offline / No Data',
      historical_performance: historicalStats,
    };
  }
}