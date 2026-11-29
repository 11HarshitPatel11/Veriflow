# Veriflow Production Deployment Runbook

This document details the production architecture, exact environment variable configuration per service, and the ordered step-by-step deployment procedure for Veriflow.

---

## 1. Target Architecture Overview

```
                      +-----------------------------+
                      |       Vercel (Client)       |
                      |   React 19 + Vite 6 (SPA)   |
                      +--------------+--------------+
                                     |
                                     | HTTPS / WSS
                                     v
                      +-----------------------------+
                      |     Render (Web Service)    |
                      |  veriflow-api (Node.js 20+) |
                      +-------+--------------+------+
                              |              |
             Enqueues Jobs    |              | State & Persistence
                              v              v
     +--------------------------+          +-------------------------+
     |   Upstash Redis (TLS)    |          |   MongoDB Atlas (M10+)  |
     |   BullMQ Queue + Cache   |          |   Multi-Tenant DB       |
     +------------+-------------+          +------------+------------+
                  |                                     |
    Pulls Jobs    |                                     | Job Status
                  v                                     v
     +--------------------------+                       |
     |  Render (Worker Service) |<----------------------+
     |      veriflow-worker     |
     +------------+-------------+
                  |
                  | Resend API (HTTPS)
                  v
     +--------------------------+
     |   Resend Transactional   |
     |      Email Delivery      |
     +--------------------------+
```

| Component | Provider / Platform | Type | Purpose |
|:---|:---|:---|:---|
| **Client** | Vercel | Single Page App (SPA) | Vite/React dashboard UI |
| **API** | Render | Web Service | Express REST API & WebSocket server |
| **Worker** | Render | Background Worker | BullMQ job consumer (emails, async tasks) |
| **Database** | MongoDB Atlas | Managed Replica Set | Persistent document store |
| **Queue / Cache** | Upstash Redis | Serverless Redis (TLS) | BullMQ message broker & distributed rate limiting |
| **Email** | Resend | Transactional API | Secure email delivery (replaces nodemailer) |

---

## 2. Environment Variables by Service

> [!NOTE]
> **Database Name Compatibility**: For new production environments, the default database name is `veriflow` or `veriflow_prod`. Existing installations can safely keep their existing database name (e.g. `orbit` or `orbit_prod`) via their `MONGO_URI` connection string; no data migration or renaming is required.

### A. Render API Web Service (`veriflow-api`)

| Variable Name | Required | Example / Description |
|:---|:---:|:---|
| `NODE_ENV` | Yes | `production` |
| `PORT` | Yes | `10000` (Render default) |
| `MONGO_URI` | Yes | `mongodb+srv://veriflow_user:<password>@cluster0.abcde.mongodb.net/veriflow_prod?retryWrites=true&w=majority` (or existing DB name) |
| `JWT_SECRET` | Yes | Minimum 64-char high-entropy hex string |
| `JWT_EXPIRES_IN` | Yes | `7d` |
| `REDIS_URL` | Yes | `rediss://default:<password>@<endpoint>.upstash.io:6379` (Upstash connection string) |
| `EMAIL_DRIVER` | Yes | `resend` |
| `RESEND_API_KEY` | Yes | `re_123456789...` (from Resend console) |
| `EMAIL_FROM` | Yes | `notifications@yourverifieddomain.com` |
| `FRONTEND_URL` | Yes | `https://veriflow-app.vercel.app` (client domain) |
| `API_BASE_URL` | Yes | `https://veriflow-api.onrender.com` (public Render URL) |

### B. Render Background Worker (`veriflow-worker`)

| Variable Name | Required | Example / Description |
|:---|:---:|:---|
| `NODE_ENV` | Yes | `production` |
| `MONGO_URI` | Yes | Same as `veriflow-api` |
| `REDIS_URL` | Yes | Same as `veriflow-api` |
| `JWT_SECRET` | Yes | Same as `veriflow-api` (used for signing email action tokens) |
| `EMAIL_DRIVER` | Yes | `resend` |
| `RESEND_API_KEY` | Yes | Same as `veriflow-api` |
| `EMAIL_FROM` | Yes | Same as `veriflow-api` |
| `FRONTEND_URL` | Yes | Same as `veriflow-api` |
| `API_BASE_URL` | Yes | Same as `veriflow-api` |

### C. Vercel Client (`veriflow-client`)

| Variable Name | Required | Example / Description |
|:---|:---:|:---|
| `VITE_API_URL` | Yes | `https://veriflow-api.onrender.com` (Render API base URL without trailing slash) |

---

## 3. Step-by-Step Deployment Order

Follow this strict ordering to prevent deployment failures:

### Step 1: Provision Data Layers (Atlas & Upstash)
1. **MongoDB Atlas:**
   - Create an M0/M10+ cluster on MongoDB Atlas in your primary cloud region.
   - Create a database user with readWrite permissions on `veriflow_prod` (or keep existing `orbit_prod`).
   - Add Network Access: allow Render egress IPs (or `0.0.0.0/0` with strong password authentication).
   - Save the connection string (`MONGO_URI`).
2. **Upstash Redis:**
   - Create a new Redis database on [Upstash](https://console.upstash.com/).
   - Select the same cloud region as Render for minimal latency.
   - Enable TLS.
   - Copy the `ioredis` / Redis URL (`rediss://default:...@...upstash.io:6379`).

### Step 2: Configure Transactional Email (Resend)
1. In the [Resend Dashboard](https://resend.com/), add and verify your sending domain (DNS TXT/MX records).
2. Generate an API Key with "Sending access" or full permissions.
3. Save `RESEND_API_KEY` and decide on `EMAIL_FROM` (e.g. `noreply@yourdomain.com`).

### Step 3: Deploy Backend Services to Render via Blueprint
1. In Render Dashboard, click **New +** -> **Blueprint**.
2. Connect your Git repository (`veriflow`) on the target branch.
3. Render reads `render.yaml` and sets up:
   - Web service: `veriflow-api` (`server/src/index.js`)
   - Worker service: `veriflow-worker` (`server/src/worker.js`)
4. Supply the secret environment variables in the Render Blueprint UI:
   - `MONGO_URI`
   - `REDIS_URL`
   - `RESEND_API_KEY`
   - `FRONTEND_URL` (can be temporarily set or updated after Step 5)
5. Deploy both services. Once built, note the public web URL (e.g., `https://veriflow-api.onrender.com`).

### Step 4: Run Tenancy Migration & Verification
Before opening the API to production traffic, run the idempotent tenancy migration to ensure schemas and compound indexes are established:
```bash
# In the Render Web Shell or a one-off task with production MONGO_URI:
node server/scripts/migrate-001-tenancy.js --dry-run
node server/scripts/migrate-001-tenancy.js --yes
node server/scripts/verify-tenancy.js
```

### Step 5: Deploy Frontend to Vercel
1. In Vercel, click **Add New Project** and select the repository.
2. Configure project settings:
   - **Framework Preset:** Vite
   - **Root Directory:** `client`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL` = `https://veriflow-api.onrender.com`
4. Deploy the project. Note the production domain (e.g., `https://veriflow.vercel.app`).
5. Update `FRONTEND_URL` in Render (`veriflow-api` and `veriflow-worker`) to match the exact Vercel domain.

### Step 6: Post-Deployment Smoke Verification
1. Access the Vercel URL and register a new organization and admin account.
2. Confirm the dashboard renders and WebSocket connection shows "Connected".
3. Send an invite to a test email address and verify delivery in the Resend logs.
4. Verify rate limiting headers on `POST /api/auth/login` (`RateLimit-Limit`, `RateLimit-Remaining`).
