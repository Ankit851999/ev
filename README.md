EV IoT Telemetry & Analytics Platform
A high-performance, distributed IoT backbone built with NestJS, Citus (Distributed PostgreSQL), Redpanda (Kafka), and Redis. This system is designed to handle high-velocity telemetry data from electric vehicles and charging meters, providing sub-millisecond real-time status lookups and sharded historical analytics.


🧠 System Design Architecture & Decisions
This project serves as a technical demonstration of a High-Availability, Scalable Telemetry Engine. Below are the core design patterns used to solve high-scale IoT challenges.

1. Distributed Data Layer (Citus & Sharding Strategy)
Standard PostgreSQL fails at scale due to single-node CPU and I/O limits. I utilized Citus to transform PostgreSQL into a distributed database.
Sharding Strategy: I implemented a composite shard key (vehicle_id + date).
The Problem: Sharding by vehicle_id alone can create "hot shards" if certain vehicles are more active.
The Solution: Adding the date to the shard key allows Citus to spread the load across workers over time while keeping a single vehicle's daily data co-located for ultra-fast 24h aggregates.
Columnar Compression: Historical tables use Columnar Storage. This is a strategic choice for IoT data which is mostly read-heavy for analytics. It provides:
Up to 10x compression on disk.
Significant I/O reduction by only reading the specific columns (e.g., soc, kwh) required for the query.

2. Message Broker & Pressure Management (Redpanda/Kafka)
To prevent the API from crashing during telemetry spikes (e.g., thousands of vehicles reporting at once), I implemented an Event-Driven Architecture.
Decoupling: The API acts only as a producer, pushing to Redpanda. This ensures a 202 Accepted response to the IoT device in sub-5ms, regardless of database load.
Consumer Backpressure: The NestJS consumer handles the database writes. If the database slows down, the consumer slows down its polling, allowing Redpanda to act as a massive buffer, ensuring zero data loss.

3. Real-Time vs. Analytical State (CQRS & Redis)
I applied the Command Query Responsibility Segregation (CQRS) principle to handle two different data speeds:
The "Hot" Path (Redis): Latest vehicle status is cached in Redis with a 24h TTL. This avoids expensive ORDER BY ts DESC queries on the main DB for "What is the car doing right now?" questions.
The "Cold" Path (Citus Replicas): Aggregates and trends (e.g., "Average SoC over 24h") are queried from a Read-only Replica. This ensures that heavy analytical queries do not lock tables or compete for resources with the "Hot" ingestion path.

4. High-Performance Indexing
While Columnar storage is great for scans, I added a specialized B-Tree index on the heap tables:

SQL
CREATE INDEX idx_vehicle_stream_performance ON vehicle_stream (vehicle_id, ts DESC);

This index is "Sort-Optimized." By indexing ts in DESC order, the database engine can perform a Backward Index Scan, instantly retrieving the most recent data points for the analytics engine without scanning the entire shard.


🚀 Key Features
Asynchronous Ingestion: Telemetry is accepted via REST, validated, and immediately queued into Redpanda (Kafka) for reliable processing.

CQRS Pattern:

Writes: Handled by a dedicated Citus Primary/Writer pool.
Reads: Analytics queries are offloaded to a Citus Replica to ensure zero impact on ingestion performance.
Real-time "Hot" Cache: Latest vehicle status is mirrored in Redis for instant dashboard updates.
Distributed Analytics: Uses Citus to shard data across multiple worker nodes, enabling fast aggregates over millions of rows.
Columnar Storage: Historical stream tables are converted to columnar format to achieve up to 10x compression.

🏗️ The Stack
Framework: NestJS (Node.js)
Message Broker: Redpanda (Kafka compatible)
Primary Database: Citus (PostgreSQL 13+)
Cache: Redis 7 (Alpine)
Infrastructure: Docker Compose

🛠️ Getting Started
Prerequisites
Docker and Docker Compose

Node.js 20+ (for local development)

Installation & Setup
Clone the repository:

Bash
git clone https://github.com/Ankit851999/ev.git
cd ev
Configure Environment: The project uses a root-level .env file. Create one based on the values in the docker-compose.yml.
Spin up the Infrastructure: This command builds the NestJS API and starts the Citus cluster (Coordinator + 2 Workers), Replicas, Redis, and Redpanda.

Bash
docker-compose up --build -d
Verify Cluster Health: Check if the Citus workers are registered:

Bash
docker exec -it citus-coordinator psql -U app -d appdb -c "SELECT * FROM master_get_active_worker_nodes();"

📡 API Reference
1. Ingest Telemetry
POST /v1/ingest Accepts telemetry from Vehicles or Meters.

Bash
curl -X POST http://localhost:3000/v1/ingest \
-H "Content-Type: application/json" \
-d '{
  "vehicleId": "EV-9921",
  "timestamp": "2026-02-02T10:00:00Z",
  "soc": 78.5,
  "kwhDeliveredDc": 12.4,
  "batteryTemp": 32
}'

2. Get Analytics
GET /v1/analytics/performance/:vehicleId Returns real-time status (Redis) + 24h historical aggregates (Citus).

Bash
curl http://localhost:3000/v1/analytics/performance/EV-9921
📊 Database Optimization
Sharding & Indexing
Data is sharded using a composite shard_key (vehicleId_date). This ensures that data for a specific vehicle on a specific day lives on a single shard, preventing "scatter-gather" performance issues.

Composite Index for fast lookups:

SQL
CREATE INDEX idx_vehicle_stream_performance ON vehicle_stream (vehicle_id, ts DESC);
Columnar Compression
To save costs on long-term storage, the stream tables are converted to Columnar storage:

SQL

SELECT alter_table_set_access_method('vehicle_stream', 'columnar');
📂 Project Structure
Plaintext

ev/
├── backend/            # NestJS Source Code
│   ├── src/            # Controllers, Services, Modules
│   └── Dockerfile      # API Container Definition
├── initdb/             # SQL Scripts for Citus/DB initialization
├── docker-compose.yml  # Full Stack Orchestration
└── .env                # Environment Variables
