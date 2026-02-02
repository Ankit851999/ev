import { Controller, Post, Body, HttpCode, HttpException, HttpStatus } from '@nestjs/common';
import { KafkaService } from './kafka.service';

@Controller('v1/ingest')
export class IngestionController {
  constructor(private readonly kafkaService: KafkaService) {}

  @Post()
  @HttpCode(202) // Return 202 Accepted (processing is async)
  async ingestTelemetry(@Body() payload: any) {
    // Basic Validation (You should use DTOs here in "Overkill" mode)
    if (!payload.timestamp) {
      throw new HttpException('Timestamp is required', HttpStatus.BAD_REQUEST);
    }
    
    const isMeter = payload.meterId && payload.kwhConsumedAc !== undefined;
    const isVehicle = payload.vehicleId && payload.soc !== undefined;

    if (!isMeter && !isVehicle) {
      throw new HttpException('Unknown telemetry format', HttpStatus.BAD_REQUEST);
    }

    // Send to Kafka
    await this.kafkaService.emitTelemetry(payload);

    return { status: 'queued', type: isMeter ? 'meter' : 'vehicle' };
  }
}