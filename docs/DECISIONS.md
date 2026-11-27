# Architectural & Security Decisions

This document records the intentional design and security decisions made during the remediation and hardening of the ORBIT platform on branch `fix/security-hotfix`.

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
