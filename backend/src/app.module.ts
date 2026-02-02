import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module'; // <--- IMPORT THIS
import { RedisService } from './redis/redis.service';
import { KafkaService } from './ingestion/kafka.service';
import { IngestionService } from './ingestion/ingestion.service';
import { AnalyticsController } from './analytics/analytics.controller';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { IngestionController } from './ingestion/ingestion.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, 
    }),
    DatabaseModule, // <--- ADD THIS HERE
  ],
  controllers: [AppController, AnalyticsController, IngestionController],
  providers: [
    AppService, 
    KafkaService, 
    IngestionService, 
    RedisService 
  ],
})
export class AppModule {}