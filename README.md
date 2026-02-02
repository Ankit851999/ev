EV IoT Telemetry & Analytics Platform
A high-performance, distributed IoT backbone built with NestJS, Citus (Distributed PostgreSQL), Redpanda (Kafka), and Redis. This system is designed to handle high-velocity telemetry data from electric vehicles and charging meters, providing sub-millisecond real-time status lookups and sharded historical analytics.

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
