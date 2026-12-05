# Veriflow — 2-Minute Demo Walkthrough Script

**Prerequisites before recording:**
- Run `npm --prefix server run seed -- --reset`
- Start backend (`npm --prefix server run dev`) and frontend (`npm --prefix client run dev`)
- Open two browser tabs side by side (Tab A and Tab B) on `http://localhost:5173/login`

---

### 0:00 – 0:15 | Login & Overview Dashboard
- **URL:** `http://localhost:5173/login`
- **Action:** Sign in with `admin@acme.com` / `password123`.
- **What's on screen (`http://localhost:5173/`):**
  - Hero block shows **`1 item needs you`** with the **`Gate`** pill (`Production Deploy Gate — AC-8`).
  - **Task Health** strip below the stats ledger shows healthy, watch, and critical counts.
  - **Blocker Radar** highlights `AC-8` blocked by `AC-5`.
- **Narration:** *"Welcome to Veriflow — an operations and approval-gated task execution platform. Right on the Overview, the hero card surfaces one pending release gate waiting for my sign-off, alongside real-time Task Health and Blocker Radar."*

---

### 0:15 – 0:40 | Create & Move a Task on the Kanban Board
- **URL:** Click **Projects** in the sidebar (`http://localhost:5173/projects`) → open **Acme Core (`AC`)** (`/projects/:id?tab=board`).
- **Action:**
  1. Click **`+`** in the **Todo** column, enter `"Verify canary rollout metrics"`, and submit.
  2. Drag the new card (`AC-13`) from **Todo** to **In Progress**.
  3. Open **Tab B** to the same board URL (`/projects/:id?tab=board`) so both tabs are visible.
- **Narration:** *"Inside the Acme Core board, tasks use fractional-indexed ordering and optimistic version checks. Dragging a card updates the board immediately and syncs over Socket.IO."*

---

### 0:40 – 1:05 | Add a Blocker & Inspect an Approval Gate
- **URL:** `/projects/:id?tab=board` (Tab A)
- **Action:**
  1. Click `AC-13` to open `TaskDetailDrawer`.
  2. Under **Blocked By**, select `AC-4` and click **+ Add** — notice the **Blocked** pill appears on the card.
  3. Close the drawer (`Esc`), click `AC-8` (**Ship checkout v2 to production**) in **In Review**.
  4. Show the blue **`GateBadge`** (`Production Deploy Gate — AC-8`) and try dragging `AC-8` to **Done** — the UI blocks the drop with a toast pointing to the pending approval workflow.
- **Narration:** *"Veriflow prevents premature shipping. Trying to move gated task AC-8 to Done is blocked until its linked approval workflow clears."*

---

### 1:05 – 1:30 | Approve Workflow & Watch Real-Time Gate Resolution
- **URL:** Click the **`GateBadge`** link inside `AC-8`'s drawer (or open `/workflows/:id` in Tab A while Tab B stays on `/projects/:id?tab=board`).
- **Action:** Click **Approve** on Level 1 (`ADMIN`).
- **What's on screen:**
  - In **Tab B** (the Kanban board), `AC-8`'s shield icon turns blue (`Gate cleared`) in real time via Socket.IO `task_updated` — no refresh needed.
- **Narration:** *"As soon as the Admin approves the gate, an atomic update resolves all linked tasks and broadcasts over Socket.IO—Tab B updates live."*

---

### 1:30 – 1:50 | Unified Decision Log & Smart Notification Bell
- **URL:** Click **Decisions** in the sidebar (`http://localhost:5173/decisions`).
- **Action:**
  1. Show the 3 pinned decisions across `AC`, `DEV`, and `Q4 Cloud Infrastructure Budget`, grouped by month.
  2. Type `"Redis"` in the search bar to filter live, then clear.
  3. Click the **Bell** icon in the topbar.
- **What's on screen:**
  - **URGENT** section at the top shows **`Gate cleared: AC-8 is ready to move to Done`**.
  - Normal updates are batched below, low-priority items are collapsed, and **Preferences** links to `/settings?tab=notifications`.
- **Narration:** *"Finally, the Unified Decision Log indexes every pinned task and workflow decision in one searchable timeline, while Smart Notifications surface urgent gate clearances immediately and batch noisy updates into quiet-hour-aware digests."*
