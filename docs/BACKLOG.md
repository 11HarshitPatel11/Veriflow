# ORBIT Project Backlog

This document records deferred features, future improvements, and known UI gaps identified during security audits and hardening.

---

## 1. Password Reset Client UI (Confirmed Missing)
- **Status:** Backend endpoint implemented (`POST /api/auth/forgot-password`, `POST /api/auth/reset-password/:token`); **no frontend page currently exists in `client/src`**.
- **Scope:**
  - Create `client/src/pages/ForgotPassword.jsx` (form accepting email, calling `/api/auth/forgot-password`).
  - Create `client/src/pages/ResetPassword.jsx` (landing page reading token from URL, accepting new password, calling `/api/auth/reset-password/:token`).
  - Add routes `/forgot-password` and `/reset-password` to `client/src/App.jsx`.
  - Add "Forgot Password?" link on `client/src/pages/Login.jsx`.

---

## 2. Organization Switcher UI (UX-20)
- **Status:** Backend tenant isolation and frontend `useActiveOrg` hook complete; visual dropdown deferred.
- **Scope:**
  - Build a visual dropdown menu in `Navbar.jsx` or `Sidebar.jsx` listing all organizations from `user.organizations`.
  - On change, invoke `authStore.setOrg(selectedOrgId)`, invalidate React Query cache, and update active state across modules.

---

## 3. Nodemailer Major Version Upgrade
- **Status:** Verified non-exploitable on current codebase (`nodemailer@8.0.5`); npm audit reports 1 high advisory.
- **Scope:**
  - Upgrade `nodemailer` to `>=10.6.1` after vetting potential breaking changes in custom transport configurations and SMTP stream handling.

---

## 4. Distributed Rate Limiting & Background Jobs (Redis / BullMQ)
- **Status:** In-memory rate limiting with `express-rate-limit` and trusted proxy currently implemented.
- **Scope:**
  - Add Redis-backed store for distributed rate limiting across multi-instance backend containers.
  - Offload email notifications and scheduled workflow escalations to BullMQ.
