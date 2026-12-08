# Veriflow Free-Tier Production Deployment Guide

This guide deploys Veriflow end-to-end using **100% free-tier services**:

| Component | Provider & Plan | Purpose |
| :--- | :--- | :--- |
| **Database** | MongoDB Atlas **M0** (Free) | Primary database (replica set enabled out of the box) |
| **Cache & Queues** | Render **Key Value** (Free) | Rate limiting, BullMQ email/reminder/digest/health-score queues |
| **API Server** | Render **Web Service** (Free, Docker) | Express API + Socket.IO (`veriflow-api`) |
| **Background Worker** | Render **Background Worker** (Free, Docker) | BullMQ worker (`veriflow-worker`) |
| **Frontend SPA** | Vercel **Hobby** (Free) | React + Vite client (`client/`) |
| **Transactional Email** | Resend **Free** | Verification, password reset, invite, notification & digest emails |

> **Important (Render Free Tier Sleep Behavior):** Render free web services spin down after **15 minutes of inactivity**. The first request after sleep takes **30–50 seconds** while the container wakes up. As an optional later optimization (not required for first deploy), you can configure a free external uptime pinger (such as UptimeRobot or Better Stack) to hit `GET /health` every 14 minutes.

---

## Deploy Order

Follow this exact sequence so every service has the URLs and credentials from its upstream dependencies:

1. **MongoDB Atlas M0** (get `MONGO_URI`)
2. **Render Key Value (`veriflow-redis`)** (get `REDIS_URL`)
3. **Render Web Service (`veriflow-api`)** (get `API_BASE_URL` = `https://<your-api>.onrender.com`)
4. **Render Background Worker (`veriflow-worker`)**
5. **Vercel Client (`client/`)** (get `FRONTEND_URL` = `https://<your-app>.vercel.app`)
6. **Update `veriflow-api`'s `FRONTEND_URL`** to the Vercel URL and **redeploy `veriflow-api`**
7. **Smoke Test** (`/health`, `/ready`, register, verify email, create workspace, board + Socket.IO)

---

## Required Environment Variables by Service

*(Never commit or paste secret values into git.)*

### 1. Render Web Service (`veriflow-api`)

| Variable Name | Required | Where to Find / Set It |
| :--- | :---: | :--- |
| `NODE_ENV` | Yes | Set to `production` |
| `PORT` | Yes | Set to `5000` (matches `server/Dockerfile`) |
| `MONGO_URI` | Yes | MongoDB Atlas -> **Database** -> **Connect** -> **Drivers** -> copy SRV string, replace `<password>`, add `/veriflow?retryWrites=true&w=majority` |
| `REDIS_URL` | Yes | Render Dashboard -> **veriflow-redis** -> **Info** -> **Internal Key Value URL** (or linked automatically via `render.yaml`) |
| `JWT_SECRET` | Yes | Generate a 64+ character random string (e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | No | Optional; defaults to `7d` |
| `WORKER_INLINE` | Yes | Set to `false` (jobs run on `veriflow-worker`) |
| `EMAIL_DRIVER` | Yes | Set to `resend` |
| `RESEND_API_KEY` | Yes | Resend Dashboard -> **API Keys** -> **Create API Key** |
| `EMAIL_FROM` | Yes | Verified sender in Resend (for initial testing without a custom domain, use `onboarding@resend.dev` for emails to your own Resend account address, or your verified domain sender) |
| `API_BASE_URL` | Yes | Render Dashboard -> **veriflow-api** -> top URL (`https://<your-api>.onrender.com`) |
| `FRONTEND_URL` | Yes | Vercel Dashboard -> your project -> **Domains** (`https://<your-app>.vercel.app`; update after Vercel deploy) |

### 2. Render Background Worker (`veriflow-worker`)

| Variable Name | Required | Where to Find / Set It |
| :--- | :---: | :--- |
| `NODE_ENV` | Yes | Set to `production` |
| `MONGO_URI` | Yes | Same Atlas connection string as `veriflow-api` |
| `REDIS_URL` | Yes | Same Render Key Value internal URL as `veriflow-api` |
| `JWT_SECRET` | Yes | Same `JWT_SECRET` as `veriflow-api` (used for signed email action links) |
| `WORKER_INLINE` | Yes | Set to `false` |
| `EMAIL_DRIVER` | Yes | Set to `resend` |
| `RESEND_API_KEY` | Yes | Same Resend API key as `veriflow-api` |
| `EMAIL_FROM` | Yes | Same `EMAIL_FROM` as `veriflow-api` |
| `FRONTEND_URL` | Yes | Same Vercel URL as `veriflow-api` (used in email links) |
| `API_BASE_URL` | Yes | Same Render API URL as `veriflow-api` |

### 3. Vercel Client (`client/`)

| Variable Name | Required | Where to Find / Set It |
| :--- | :---: | :--- |
| `VITE_API_URL` | Yes | Vercel Project -> **Settings** -> **Environment Variables** -> set to `https://<your-api>.onrender.com/api` |
| `VITE_SOCKET_DELTA_SYNC` | No | Optional; set to `false` (default) |

---

## First Deploy Checklist (Step-by-Step)

Follow these numbered steps in order:

1. **Create MongoDB Atlas M0 Cluster:**
   - Sign in at [cloud.mongodb.com](https://cloud.mongodb.com) and click **Build a Database** -> choose **M0 Free** -> click **Create Deployment**.
   - Under **Security** -> **Database Access**, click **Add New Database User**, create a username and strong password with **Read and write to any database**, and save the password.
   - Under **Security** -> **Network Access**, click **Add IP Address** -> click **Allow Access from Anywhere** (`0.0.0.0/0`) so Render's dynamic IPs can connect -> click **Confirm**.
   - Go to **Database** -> click **Connect** -> **Drivers** -> copy the connection string and save it as your `MONGO_URI` (inserting your password and `/veriflow` before `?`).
2. **Create Resend API Key:**
   - Sign in at [resend.com](https://resend.com) -> click **API Keys** in the left sidebar -> **Create API Key** -> copy the key (`re_...`) for `RESEND_API_KEY`.
   - Note your sender address (`EMAIL_FROM`), either a verified domain address or `onboarding@resend.dev` for initial testing.
3. **Create Render Blueprint (Key Value + API + Worker):**
   - Sign in at [dashboard.render.com](https://dashboard.render.com) with GitHub.
   - Click **New +** -> **Blueprint** -> select your `11HarshitPatel11/veriflow` repository -> click **Connect**.
   - Render reads `render.yaml` and shows `veriflow-redis`, `veriflow-api`, and `veriflow-worker` (all on `plan: free`).
   - When prompted for the `sync: false` environment variables, paste `MONGO_URI`, `JWT_SECRET` (64+ random chars), `RESEND_API_KEY`, `EMAIL_FROM`, and temporary placeholder `https://localhost` for `FRONTEND_URL`.
   - Click **Apply** and wait for `veriflow-redis`, `veriflow-api`, and `veriflow-worker` to show **Live** / **Available**.
   - Open **veriflow-api** in the Render dashboard, copy its public `https://<your-api>.onrender.com` URL, and set `API_BASE_URL` on both `veriflow-api` and `veriflow-worker` if not already set.
4. **Deploy Frontend on Vercel:**
   - Sign in at [vercel.com](https://vercel.com) with GitHub -> click **Add New...** -> **Project** -> import `11HarshitPatel11/veriflow`.
   - Set **Root Directory** to `client` (click **Edit** next to Root Directory -> select `client`).
   - Confirm **Framework Preset** is `Vite`, **Build Command** is `npm run build`, and **Output Directory** is `dist`.
   - Expand **Environment Variables**, add `VITE_API_URL` = `https://<your-api>.onrender.com/api`, and click **Deploy**.
   - Once deployed, copy your production domain (`https://<your-app>.vercel.app`).
5. **Update `FRONTEND_URL` & Redeploy API:**
   - Go back to Render -> **veriflow-api** -> **Environment** -> update `FRONTEND_URL` to `https://<your-app>.vercel.app` (no trailing slash) -> **Save Changes**.
   - Do the same for **veriflow-worker** -> **Environment** -> update `FRONTEND_URL`.
   - Render automatically redeploys `veriflow-api` (or click **Manual Deploy** -> **Deploy latest commit**).
6. **Smoke Test Production:**
   - Open `https://<your-api>.onrender.com/health` -> expect `200 {"status":"healthy",...}` (wait 30–50s if waking from sleep).
   - Open `https://<your-api>.onrender.com/ready` -> expect `200 {"status":"ready","checks":{"database":"connected","redis":"connected"}}`.
   - Open `https://<your-app>.vercel.app`, register a new user, verify email via Resend, create an organization, create a project and task, and confirm real-time updates work.
