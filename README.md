# Veriflow

[![CI](https://github.com/11HarshitPatel11/veriflow/actions/workflows/ci.yml/badge.svg)](https://github.com/11HarshitPatel11/veriflow/actions/workflows/ci.yml)

Multi-tenant engineering operations & approval-gated task execution platform built with Node.js, TypeScript, Express, MongoDB, Redis, BullMQ, Socket.IO, and React.

![Veriflow Kanban Board](docs/design/screens/taskflow/board-1440-dark.png)

## Features

1. **Kanban & List Execution (`TaskFlow`)** — Drag-and-drop board with fractional-indexed ordering, optimistic concurrency (`version` preconditions), and keyboard-accessible list view.
2. **Approval Gates** — Attach `APPROVAL` workflows to `in_review` tasks (`POST /api/tasks/:id/gate`), blocking `in_review -> done` (`409 GATE_BLOCKED`) until approved or rejected.
3. **Blocker Radar** — Cycle-free (`DFS`) inter-task dependency graph with transitive impact counts, root-cause identification, and capacity-aware team workload tracking.
4. **Smart Notifications** — Priority-tiered dispatcher (`urgent`, `normal`, `low`) with per-user quiet hours in their local IANA timezone and configurable `batchWindowMinutes` grouping.
5. **Auto Digest** — Scheduled BullMQ repeatable job (`07:00` user-local time) delivering themed HTML summaries of overdue, blocked (`>48h`), health-critical (`<70`), and pending approval items.
6. **Unified Decision Log** — Organization-wide `/decisions` timeline aggregating pinned `isDecision` comments from both tasks and workflows with debounced search, filters, and cursor pagination.
7. **Task Health Score** — Nightly BullMQ scoring (`0–100`) flagging stale progress, missing assignees, past-due dates, `>72h` blockers, and missing hour estimates.
8. **Multi-Tenant RBAC** — Strict `orgId` scoping on every model and query, `protect` + `tenantGuard` + `restrictTo` middleware, and Zod `.strict()` input validation.
9. **Real-Time Collaboration** — Verified `org_<id>` and `project_<id>` Socket.IO rooms for live board updates, gate resolutions, and notification badge counts.
10. **Immutable Audit Log** — Append-only security and governance trail (`AuditLog`) with schema-level guards blocking updates and deletes.

## Architecture

```mermaid
flowchart LR
    Browser["Browser (React + Vite SPA)"] -->|HTTPS REST| ExpressAPI["Express API (Node.js + TS/JS)"]
    Browser <-->|WSS| SocketIO["Socket.IO (org/project rooms)"]
    ExpressAPI <-->|Mongoose| MongoDB["MongoDB"]
    ExpressAPI <-->|Rate Limit & Queues| Redis["Redis"]
    Redis <-->|Delayed & Repeatable Jobs| BullMQWorker["BullMQ Worker (Emails & Digests)"]
    ExpressAPI --> SocketIO
```

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js, Express, TypeScript + JavaScript, Mongoose, Zod, Winston, Socket.IO |
| **Frontend** | React 19, Vite, Tailwind CSS (CSS design tokens), TanStack Query, Zustand, `@dnd-kit`, React Hook Form |
| **Infra** | MongoDB, Redis, BullMQ, Resend (email), Helmet, `express-rate-limit` |
| **Testing** | Jest, Supertest, `mongodb-memory-server`, Vitest, Playwright, Lighthouse |

## Quick Start

### Prerequisites
- Node.js >= 18
- MongoDB (local or Atlas)
- Redis (optional in development; required for production rate limiting and BullMQ workers)

### Setup
```bash
git clone https://github.com/11HarshitPatel11/veriflow.git
cd veriflow

# 1. Install dependencies
npm --prefix server install
npm --prefix client install

# 2. Configure environment
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Build TypeScript backend modules & seed demo data
npm --prefix server run build
cd server
npm run seed          # Idempotent seed (Acme Corp)
npm run seed -- --reset  # Clear and rebuild demo data
cd ..

# 4. Run development servers
npm --prefix server run dev
npm --prefix client run dev
```

Demo login credentials (seeded by `npm run seed`):
- **Admin:** `admin@acme.com` / `password123`
- **Manager:** `manager@acme.com` / `password123`
- **Finance:** `finance@acme.com` / `password123`
- **Employee:** `employee@acme.com` / `password123`
- **HR:** `hr@acme.com` / `password123`

## Run with Docker

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec api node scripts/seed.js
```

Services started: `mongo` (replica set `rs0`), `redis`, `mailpit` (`http://localhost:8025`), `api` (`http://localhost:5000`), `worker`, and `web` (`http://localhost:5173`).
To stop and remove all containers and volumes: `docker compose down -v`.

## Live Demo

Demo URL coming soon — see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## API Documentation

See [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Contributing

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for branch naming, commit conventions, local/Docker test commands, and CI gates.

## License

MIT — see [LICENSE](LICENSE).
