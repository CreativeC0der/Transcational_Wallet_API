# Wallet App Starter

## Technology Choices

- **Node.js & Express**: Fast, scalable, and widely adopted for building REST APIs.
- **PostgreSQL**: Reliable open-source relational database with strong ACID guarantees and advanced features for concurrency.
- **node-postgres (pg)**: Robust PostgreSQL client for Node.js, supporting connection pooling and advanced queries.
- **Docker Compose**: Simplifies local development by orchestrating multi-container setups (app + database).

## How to Spin Up the Database and Run the Seed Script

1. **Install Docker & Docker Compose**
2. **Start the services** (database and app) using:
   ```sh
   docker-compose up --build
   ```
   - This will:
     - Start a PostgreSQL container (`postgresDB`) with credentials from `docker-compose.yml`.
     - Automatically run the `seed.sql` script to initialize tables and seed data.
     - Start the Node.js app container (`app`).
3. The database will be accessible at `localhost:5433` (default Postgres port inside container is 5432).
4. The app will be accessible at `localhost:3000`.

## Seeding the Database
- The `seed.sql` script is automatically executed by Postgres on first startup (via the Docker volume mount in `docker-compose.yml`).
- To re-seed, you can remove the Docker volume:
  ```sh
  docker-compose down -v
  docker-compose up --build
  ```

## Concurrency Strategy

- **Database Transactions**: All wallet operations (topup, spend, bonus) are wrapped in SQL transactions to ensure atomicity and consistency.
- **Idempotency Keys**: Each request includes a unique key. The service stores processed keys and their responses, so duplicate requests (e.g., from retries) are safely ignored or replayed.
- **Row-Level Locking**: For critical updates (like balance changes), the code uses `SELECT ... FOR UPDATE` to lock rows, preventing race conditions and ensuring correct balances even under concurrent requests.

## Environment Variables

- The app reads DB connection info from environment variables (see `.env`).
- When running via Docker Compose, these are set in `docker-compose.yml`.

## Files
- `index.js`: Entry point, starts the server.
- `db.js`: Sets up the PostgreSQL connection pool.
- `seed.sql`: Database schema and seed data.
- `controllers/`, `services/`: Business logic and API endpoints.
- `Dockerfile`, `docker-compose.yml`: Container setup for local development.
