# Architectural & Security Decisions

This document records the intentional design and security decisions made during the remediation, hardening, authentication rebuild, and rebranding of the Veriflow platform.

---

## 1. Invite Routes Access Control: Restricted to `ADMIN`
- **Context:** The original audit noted that invite endpoints (`/api/orgs/:orgId/invite` and `/api/orgs/:orgId/invites`) could conceptually allow `ADMIN`, `MANAGER`, and `HR` roles.
- **Decision:** All organization invite operations (`POST /`, `GET /`, `POST /:id/resend`, `PATCH /:id/revoke`) are restricted exclusively to `ADMIN` via `router.use(tenantGuard, restrictTo('ADMIN'))`.
- **Rationale:** Organization membership management involves tenant privilege delegation and user onboarding. Restricting invitations strictly to `ADMIN` prevents privilege escalation or unauthorized member onboarding by intermediate roles (`MANAGER` or `HR`) until granular role-based permissions (via the Roles Matrix module) are fully mapped.
- **Tenant Scope Enforcement:** In addition to requiring `ADMIN` in the active organization, `tenantGuard` explicitly checks that if `:orgId` is present in the route URL, it strictly matches the `x-org-id` header (`req.params.orgId === req.orgId`). Any mismatch is immediately rejected with HTTP 403 Forbidden.

---

## 2. Canonical Forms Over Dual-Format Acceptance
- **Calendar Dates:** Standardized on `startTime` and `endTime` (ISO 8601 strings). The legacy non-canonical parameters `start` and `end` were removed from `createEventSchema` and `getEventsSchema` and are rejected with HTTP 400.
- **Announcement Priority:** Standardized on lowercase enum `['normal', 'important', 'urgent']`. Legacy uppercase inputs (`LOW`, `MEDIUM`, `HIGH`, `URGENT`) are rejected with HTTP 400.
- **Channel Type:** Standardized on lowercase enum `['public', 'private']`. Legacy flag `isPrivate: boolean` was removed and is rejected with HTTP 400.

---

## 3. Centralized Frontend Context Resolution (`useActiveOrg`)
- **Context:** Multiple pages previously used disparate, copy-pasted logic to resolve active organization and user roles, frequently falling back to `user.organizations[0]` or raw `localStorage` reads.
- **Decision:** Extracted `client/src/hooks/useActiveOrg.js` to serve as the single source of truth for active tenant state (`{ orgId, org, role, orgName, isAdmin, hasRole }`) directly from the Zustand `useAuthStore`.
- **Route Protection:** Created `RoleRoute.jsx` to guard sensitive routes (`/audit`, `/roles`, `/members`) and prevent unauthorized rendering before API calls execute.

---

## 4. Immutable Audit Logs
- **Decision:** Implemented Mongoose middleware hooks on `audit.model.js` that actively throw errors on any attempt to update (`updateOne`, `updateMany`, `findOneAndUpdate`) or delete (`deleteOne`, `deleteMany`, `findOneAndDelete`) audit log records.
- **Rationale:** Audit records must represent an immutable historical ledger for compliance and forensic verification.

---

## 5. In-Memory Access Tokens & httpOnly Refresh Cookie
- **Context:** Storing JWT access tokens in `localStorage` exposes users to token extraction via Cross-Site Scripting (XSS).
- **Decision:** The 15-minute access token is kept in memory only within the client application (Zustand store). The 30-day refresh token is delivered and managed strictly as an `httpOnly`, `SameSite=Lax`, `Secure` cookie scoped to `/api/auth`.
- **Single-Flight Refresh:** On HTTP 401, client Axios interceptors pause outgoing requests and execute a single-flight `POST /api/auth/refresh`. Concurrent requests are queued and replayed upon successful refresh.

---

## 6. Refresh Token Rotation & Token Family Reuse Detection
- **Decision:** Every refresh invocation rotates the refresh token: the presenting session is marked revoked, and a new session with a fresh 256-bit hashed token is created sharing the same `familyId`.
- **Reuse Detection:** If an already-rotated or revoked token is presented, the server immediately revokes all active sessions belonging to that `familyId` and returns 401 `REFRESH_TOKEN_REUSE_DETECTED`.

---

## 7. Registration Without Automatic Tenant Binding
- **Context:** Previously, registration accepted `orgName` and automatically joined existing organizations if the name collided (SEC-21).
- **Decision:** User registration (`POST /api/auth/register`) strictly registers an individual person with empty `organizations: []`. Creating or joining an organization is separated into explicit subsequent steps (`POST /api/organizations` or `POST /api/invites/accept`).

---

## 8. Email Verification as a Gate for Workspace Participation
- **Decision:** Unverified users can register and browse non-tenant account settings, but cannot create an organization, send invitations, or accept invitations. Attempting to do so returns 403 `EMAIL_NOT_VERIFIED`.

---

## 9. Account Lockout & Constant-Time Dummy Comparisons
- **Decision:** Accounts are temporarily locked for 15 minutes after 5 consecutive failed login attempts within a 15-minute window.
- **Timing Equalization:** When user lookup yields no match or the account is locked, `bcrypt.compare(password, DUMMY_HASH)` executes to ensure constant-time response latency, neutralizing user enumeration side-channel attacks.

---

## 10. Session Revocation Semantics
- **Password Reset (`POST /api/auth/reset-password/:token`)**: Revokes ALL active sessions for the user across all devices and clears any lockout.
- **Password Change (`POST /api/auth/change-password`)**: Revokes ALL OTHER active sessions while preserving the current active session.
- **Last Admin Protection (`POST /api/organizations/:orgId/leave`)**: A user cannot leave an organization if they are the sole remaining `ADMIN` in that organization (returns 400 `CANNOT_LEAVE_AS_LAST_ADMIN`).

---

## 11. Refresh Cookie Migration & Backward Compatibility (`orbit_refresh_token` -> `veriflow_refresh_token`)
- **Context:** Renaming the product from ORBIT to Veriflow involves updating the session refresh cookie name from `orbit_refresh_token` to `veriflow_refresh_token`. A breaking change would invalidate active sessions and forcibly log out all users.
- **Decision:** For one release cycle, `POST /api/auth/refresh` supports dual-cookie resolution, accepting either `veriflow_refresh_token` or legacy `orbit_refresh_token`. Upon presenting a valid legacy cookie, the endpoint rotates the session, issues `veriflow_refresh_token`, and explicitly clears `orbit_refresh_token` (`Max-Age=0`).
- **Logout Behavior:** Both `POST /api/auth/logout` and `POST /api/auth/logout-all` always clear both `veriflow_refresh_token` and `orbit_refresh_token` cookies.
- **Scheduled Removal Date:** This backward compatibility shim will be removed in release **`v0.5.0`** (estimated January 30, 2027).

---

## 12. TaskFlow Core Engine Decisions
- **Fixed 6-Status State Machine & Optimistic Concurrency:** TaskFlow tasks use a fixed 6-status lifecycle (`backlog`, `todo`, `in_progress`, `in_review`, `done`, `canceled`) governed by `ALLOWED_TASK_TRANSITIONS`. Moves require `expectedVersion` and execute atomically via `findOneAndUpdate` with preconditions (`_id`, `orgId`, `status`, `version`, `archivedAt: null`), returning `409 VERSION_CONFLICT` with the latest `currentTask` on concurrent modification.
- **Project Key & Sequential Task Numbers (`<KEY>-<number>`):** Each project has an org-unique 2–5 uppercase letter `key` (`[A-Z]{2,5}`) and an atomic `taskCounter` incremented via `findOneAndUpdate(..., { $inc: { taskCounter: 1 } })` after request/assignee validation. Numbers are **unique and strictly monotonic** per project under concurrency; however, if `Task.create` fails with a database error after counter allocation (without a multi-document transaction), a gap may appear (not guaranteed gap-free on DB write failure).
- **In-House Base-62 Fractional Indexing:** Rather than adding an external npm dependency, `server/src/modules/task/ordering.ts` implements ASCII-ordered base-62 fractional indexing (`generateKeyBetween`) so Kanban column reorders require updating only a single document's `order` string.
- **Backward-Compatible `capacityHours` Default (No Migration):** Each `user.organizations` subdocument defines `capacityHours` (default `40`). Existing documents with `capacityHours === undefined` are treated as `40` at read time in `/api/workload` without requiring a data migration.
- **Blocker & Lifecycle Edge-Case Policies:**
  - **Archiving / Canceling Blockers:** Both moving a blocker to `done`/`canceled` and soft-archiving a blocker (`DELETE /api/tasks/:id`) resolve the dependency for downstream tasks; when no open non-archived blockers remain, `isBlocked` becomes `false` and the downstream assignee is notified.
  - **Moving a Blocked Task (`in_progress` / `done`):** Allowed with a non-blocking `warnings` array in the `PATCH /api/tasks/:id/move` response (`200`) rather than a hard `409` rejection, so teams can triage urgent work while keeping blocker visibility.
  - **Assignee Leaving Organization:** When a user leaves an organization (`POST /api/organizations/:orgId/leave`), their open non-archived tasks in that organization are automatically unassigned (`assigneeId: null`) and their sockets are evicted from `org_<id>` and `project_<id>` rooms.
- **In-Process Blocker Cycle Lock Limitation:** `addBlocker` serializes dependency graph checks and writes per organization via an in-process async lock (`withOrgBlockerLock`). In a multi-instance horizontal deployment without MongoDB multi-document transactions, a distributed lock or replica-set transaction would be required to prevent cross-instance cycle races.
- **Task Description Editor (Tiptap Deferred):** `TaskDetailDrawer` uses a plain `<textarea>` for task descriptions for now. Rich-text editing will replace it once Tiptap is introduced in the upcoming Docs module.
- **Socket Reconnect Delta Sync Toggle (`VITE_SOCKET_DELTA_SYNC`):** Default `false` (falls back to invalidating `['tasks', projectId]` on socket reconnect). When enabled (`"true"`), reconnect fetches only tasks matching `updatedAt > lastFetchedAt`, no-ops if empty, patches up to 10 changed tasks in cache, and falls back to full invalidation if `> 10` tasks changed.


### Approval Gates & Task Health Score (`feat/veriflow-usp`)

- **Approval Gate Enforcement & Ordering:** `moveTask` checks `expectedVersion` first (`409 VERSION_CONFLICT`) and then checks `gate` when transitioning `toStatus === 'done'`. An unresolved gate whose linked `APPROVAL` workflow is not `REJECTED` returns `409 GATE_BLOCKED` with `{ gateId, workflowId, workflowTitle, currentWorkflowStatus }`. Transitions into `in_review` remain unrestricted; `REJECTED` workflows clear the gate (`resolutionReason: 'REJECTED'`) so tasks are never permanently deadlocked.
- **Concurrent Gate Resolution Idempotency:** `approveStep` in `workflow.service.js` executes an atomic `Workflow.findOneAndUpdate` guarded by `status: 'SUBMITTED'` and `approvalSteps.$elemMatch({ level, status: 'PENDING' })`, so only one concurrent approver can win the final transition. `resolveGatesForWorkflow` additionally uses an atomic `Task.updateMany` filtered by `{ orgId, 'gate.workflowId': workflowId, 'gate.resolvedAt': null, archivedAt: null }`, making gate resolution idempotent under duplicate calls or retries.
- **Task Health Score Formula & Nightly Batch vs. Real-Time:** `computeTaskHealthScore` starts at `100` and deducts `-30` (stale `>10` days in `in_progress`/`in_review`), `-20` (unassigned and not `backlog`/`done`/`canceled`), `-25` (`dueDate < now` and not `done`/`canceled`), `-20` (`isBlocked && blockedForHours > 72`), and `-10` (`in_progress` with no `estimateHours`), clamped to `[0, 100]`. Scoring runs in a nightly BullMQ job (`0 2 * * *` UTC) batched per `orgId` with `Task.bulkWrite(..., { ordered: false })` instead of real-time on every read/write because time-decay penalties (stale age, overdue `dueDate`, `>72h` blocker age) change without task mutations and recomputing blocker graphs on every list request would add O(N) graph overhead.
