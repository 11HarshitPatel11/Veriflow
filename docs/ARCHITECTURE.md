# Veriflow System Architecture (`ARCHITECTURE.md`)

This document outlines the real physical and logical architecture of the Veriflow platform, details each core module, and documents the roadmap from the current baseline to the planned TaskFlow engine.

---

## 1. System Topology & Runtime Components

Veriflow is designed as a modular, horizontally scalable multi-tenant platform.

```
┌────────────────────────────────────────────────────────┐
│                   Vercel / Frontend                    │
│                 React + Vite SPA Client                │
└──────────────────────────┬─────────────────────────────┘
                           │ HTTPS / WSS
                           ▼
┌────────────────────────────────────────────────────────┐
│                   Render / Web API                     │
│         Express.js + Socket.io Server (Node.js)        │
│   - Rate Limiter (Redis-backed, fail-closed in prod)   │
│   - Auth & TenantGuard Middlewares                     │
│   - Zod Schema Validation                              │
│   - Liveness (/health) & Readiness (/ready) Probes     │
└──────────────┬──────────────────────────┬──────────────┘
               │                          │
               │ Mongoose                 │ BullMQ Jobs
               ▼                          ▼
┌──────────────────────────┐   ┌─────────────────────────┐
│     MongoDB Atlas        │   │      Upstash Redis      │
│  Multi-Tenant Database   │   │  Rate Limiting & Queues │
└──────────────────────────┘   └──────────┬──────────────┘
                                          │
                                          ▼
                               ┌─────────────────────────┐
                               │   Render Worker / API   │
                               │   BullMQ Queue Worker   │
                               │  - Email Queue (Resend) │
                               │  - Reminder Queue (9AM) │
                               └──────────┬──────────────┘
                                          │
                                          ▼
                               ┌─────────────────────────┐
                               │       Resend API        │
                               │   Transactional Email   │
                               │  (Dev: Log / Mailpit)   │
                               └─────────────────────────┘
```

### Component Roles

1. **Client SPA (Vercel)**:
   - React 18 single-page application built with Vite and TailwindCSS.
   - Communicates with API via Axios (HTTP) and Socket.io client (WebSockets).
   - Injects `x-org-id` on tenant-scoped requests and manages JWT tokens.

2. **Web API Service (Render)**:
   - Express.js application handling REST API endpoints and real-time Socket.io connections.
   - Strict request lifecycle: CORS -> Request ID -> Rate Limiter -> Protect -> TenantGuard -> Validation -> Controller.
   - Exposes `/health` (liveness probe) and `/ready` (readiness probe checking MongoDB and Redis).
   - Implements graceful shutdown draining HTTP connections, sockets, and queues with a 10-second hard fallback.

3. **Background Worker Service (Render / BullMQ)**:
   - Worker process executing asynchronous jobs off Redis queues.
   - Can run as a standalone worker service or inline within the API web service when `WORKER_INLINE=true`.
   - **Email Queue**: Processes transactional emails via Resend with exponential backoff, token redaction on failed jobs, and idempotency tracking.
   - **Reminder Queue**: Repeatable daily job (09:00 cron) evaluating pending approvals/tasks and triggering batched notifications.

4. **Persistence Layer**:
   - **MongoDB**: Primary document store. Strict tenancy isolation with `{ orgId }` indexing on every tenant-scoped collection.
   - **Redis**: In-memory data store for distributed auth rate-limiting (`rate-limit-redis`) and BullMQ job management.

---

## 2. Core Modules Breakdown

The backend codebase (`server/src/`) is organized into domain-specific modules:

| Module | Core Models | Key Responsibilities | Current State |
| :--- | :--- | :--- | :--- |
| **Auth** | `User`, `RefreshToken` | User registration, authentication, JWT signing, password reset flows, profile management. | Production-ready, rate-limited, centralized error handling. |
| **Organization** | `Organization` | Organization lifecycle, membership management, tenant switching, case-insensitive unique naming (`nameLower`). | Production-ready, isolated multi-tenancy. |
| **Roles & RBAC** | `Role` | Customizable role-based access control, typed permission matrices (`module` + `actions`). | Production-ready with strict enum validation. |
| **Invites** | `Invite` | Organization invite links, email invitations, role pre-assignment, tenant verification. | Production-ready, ADMIN-guarded invite generation. |
| **Communication** | `Channel`, `Message`, `Conversation` | Multi-tenant team channels, direct messaging, Socket.io broadcast scoped to `org_<orgId>` rooms. | Production-ready, tenant-isolated. |
| **Calendar** | `CalendarEvent` | Team scheduling, event tracking, canonical time keys (`startTime`, `endTime`). | Production-ready, strict schema validation. |
| **Announcements** | `Announcement` | Organization-wide announcements with priority levels (`LOW`, `MEDIUM`, `HIGH`, `URGENT`). | Production-ready, tenant-scoped. |
| **Notifications** | `Notification` | In-app user notifications, read/unread status tracking, real-time push events. | Production-ready, batched query support. |
| **Audit** | `Audit` | Append-only immutable audit trail capturing actor, target, state transitions, and request context. | Production-ready, mutation-blocked. |
| **Workflows (Legacy)** | `Workflow` | Linear approval and incident workflows, sequential step transitions, legacy cron-based reminders. | Functional baseline; coexists with TaskFlow. |
| **TaskFlow Projects & Tasks** | `Project`, `Task` | **EXISTING (TypeScript):** Org-scoped projects (`<KEY>-<number>` atomic counter), 6-status Kanban tasks with optimistic locking (`version`), base-62 fractional ordering, DFS blocker cycle detection & impact graph, weekly workload/capacity API, and `project_<id>` Socket.io rooms. | **EXISTING** (`server/src/modules/project`, `server/src/modules/task`). |

---

## 3. Existing vs. Planned Architecture: The TaskFlow Roadmap

### Baseline (Current State)
The existing workflow module (`workflow.model.js`, `workflow.routes.js`, `workflow.controller.js`) supports basic sequential step progression for approvals and incident reporting:
- Static steps defined at creation.
- Linear state progression (`PENDING` -> `APPROVED` / `REJECTED`).
- Basic notification dispatch upon transition.
- Daily reminder scans for pending workflows.

### Planned TaskFlow Engine (Next Phase)
TaskFlow replaces legacy workflows with an extensible, event-driven workflow and task orchestration engine built natively in TypeScript using the newly established infrastructure:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        TaskFlow Engine Architecture                    │
│                                                                        │
│   ┌─────────────────────┐                 ┌────────────────────────┐   │
│   │  TaskFlow Blueprint │                 │   TaskFlow Instance    │   │
│   │    (Definition)     │──instantiates──▶│    (State Machine)     │   │
│   └─────────────────────┘                 └───────────┬────────────┘   │
│                                                       │                │
│                         ┌─────────────────────────────┼────────────┐   │
│                         ▼                             ▼            ▼   │
│              ┌────────────────────┐         ┌───────────┐   ┌──────┴─┐ │
│              │ Actionable Tasks   │         │ SLA Guard │   │ Audit  │ │
│              │ (Assigned to Role/ │         │ (BullMQ)  │   │ Trail  │ │
│              │  User per Step)    │         └───────────┘   └────────┘ │
│              └────────────────────┘                                    │
└────────────────────────────────────────────────────────────────────────┘
```

#### Key Planned Capabilities:
1. **Dynamic TaskFlow Blueprints (`taskflow_definitions`)**:
   - Graph-based workflow definitions supporting branching conditions, parallel steps, and conditional approvals.
   - Strict Zod validation on node graph definitions and trigger criteria.
2. **State Machine Execution Engine**:
   - Atomic state transitions using MongoDB preconditions (`findOneAndUpdate`) to prevent race conditions.
   - Typed transition handlers implemented in TypeScript using `TenantRequest`.
3. **Actionable Task Allocations (`taskflow_tasks`)**:
   - Granular task generation per workflow step, supporting dynamic assignment by role or individual user.
   - Action links with HMAC tokens for one-click email approvals.
4. **BullMQ SLA Timers & Escalations**:
   - Dedicated BullMQ queue for step timeout tracking and SLA breach escalations.
   - Delayed jobs scheduled upon node activation; canceled if task is completed before deadline.
5. **Event-Driven Audit & Webhooks**:
   - Detailed step execution history recorded in the immutable audit log.
   - Real-time updates pushed to the client via tenant-scoped Socket.io events.

---

## 4. Foundation Delivered for TaskFlow

The `feat/infrastructure` milestone provides the required architectural building blocks for TaskFlow:
- **TypeScript Pipeline**: `tsconfig.json`, `typedConfig.ts`, and typed `TenantRequest` helper ready for new TaskFlow engine modules.
- **Robust Background Workers**: Distributed BullMQ queue infrastructure with automated retries, secret redaction, and idempotency guarantees.
- **Fail-Closed Security**: Redis-backed rate limiting ensuring security under horizontal scale.
- **Unified Observability**: `/health` and `/ready` probes for automated container orchestration, accompanied by graceful zero-downtime shutdown handling.
- **Engineering Constitution (`RULES.md`)**: Strict guidelines governing tenancy, Zod schemas, atomic updates, and test coverage for all upcoming TaskFlow PRs.

---

## 5. Client Architecture (Veriflow Design System & SPA)

The frontend (`client/src/`) is a React 19 + Vite 7 + Tailwind CSS v3 SPA structured around token-driven theming, lazy route splitting, and tenant-aware state:

```
client/src/
├── styles/tokens.css            # Dark (default) & Light ([data-theme="light"]) CSS custom properties
├── context/ThemeContext.jsx     # Theme persistence (veriflow_theme) & document attribute sync
├── components/
│   ├── ui/                      # Design primitives (Button, Input, Select, Card, Pill, Modal, Avatar, Skeleton, EmptyState, ErrorState)
│   ├── illustrations/           # Inline theme-aware SVGs (<3KB each): VeriflowLogo, HeroVerifyScene, ProjectTiles, EmptyIllustrations
│   ├── auth/AuthSplitLayout.jsx # Split navy-brand + themed-form shell for all Auth & Onboarding routes
│   ├── layout/                  # Persistent Navy shell (Layout, Sidebar, Navbar, MobileNav, WorkspaceSwitcher)
│   ├── command-palette/         # Lazy-loaded Ctrl/Cmd+K modal & extensible commandRegistry.js + g->d/a/c/k chords
│   └── common/                  # Route guards (ProtectedRoute, PublicOnlyRoute, VerifiedRoute, RoleRoute) & form helpers
├── pages/                       # Route-split pages via React.lazy() in App.jsx (+ dev-only pages/dev/ excluded in prod)
├── store/                       # Zustand stores (authStore, communicationStore, calendarStore)
├── hooks/useActiveOrg.js        # Active tenant context, orgId, role & hasRole() helpers
├── services/api.js              # Axios client with single-flight refresh rotation & x-org-id header injection
└── utils/                       # Pure helpers (overviewMetrics.js, storageMigration.js)
```

### Key Client Patterns
- **Route Splitting:** All pages and `CommandPalette` are loaded via `React.lazy()` + `Suspense` in `App.jsx`, cutting the main entry chunk from `624 kB` to `339 kB` (`102.65 kB` gzip).
- **Dev Playground Isolation:** `/dev/design` and `/dev/design/overview` are gated behind `import.meta.env.DEV` so zero design-sandbox code ships in `client/dist/`.
- **Single-Flight Token Refresh:** `services/api.js` deduplicates concurrent `401` refresh calls so expired access tokens rotate cleanly via the `veriflow_refresh_token` HttpOnly cookie.
- **Deterministic Illustrated Avatars:** `Avatar.jsx` falls back deterministically from `userId` to 1 of 4 inline SVG portraits when no profile image URL is present.
