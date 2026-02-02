import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { Kafka, Consumer, Producer } from 'kafkajs';
import { IngestionService } from './ingestion.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private kafka: Kafka;
  private consumer: Consumer;
  private producer: Producer; // <--- Add Producer
  private readonly logger = new Logger(KafkaService.name);

  constructor(
    private readonly ingestionService: IngestionService,
    private readonly configService: ConfigService,
  ) {
    const broker = this.configService.get<string>('KAFKA_BROKER');
    this.kafka = new Kafka({
      brokers: [broker || 'localhost:9092'],
    });

    this.consumer = this.kafka.consumer({ groupId: 'telemetry-group' });
    this.producer = this.kafka.producer(); // <--- Initialize Producer
  }

  async onModuleInit() {
    // Connect Producer
    await this.producer.connect();
    
    // Connect Consumer
    await this.consumer.connect();
    await this.consumer.subscribe({ topic: 'telemetry', fromBeginning: false });

    await this.consumer.run({
      eachMessage: async ({ message }) => {
        if (!message.value) return;
        try {
          const payload = JSON.parse(message.value.toString());
          await this.ingestionService.handleTelemetry(payload);
        } catch (e) {
          this.logger.error(`Parse Error: ${e.message}`);
        }
      },
    });
    this.logger.log('Kafka Consumer & Producer connected');
  }

  // <--- New Method to Publish Events
  async emitTelemetry(data: any) {
    await this.producer.send({
      topic: 'telemetry',
      messages: [{ value: JSON.stringify(data) }],
    });
  }

  async onModuleDestroy() {
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }
}