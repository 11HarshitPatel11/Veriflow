# Veriflow Project Backlog

This document records completed items, deferred features, and planned future enhancements for the Veriflow platform.

---

## Completed in Recent Sprints

### 1. Password Reset Client UI — COMPLETED (v0.4.0)
- `client/src/pages/ForgotPassword.jsx` and `client/src/pages/ResetPassword.jsx` implemented using React Hook Form + Zod.
- Integrated strength meter, token stripping from URL bar, and link on `Login.jsx`.

### 2. Organization Switcher UI (UX-20) — COMPLETED (v0.4.0)
- Linear-style `WorkspaceSwitcher.jsx` integrated into `Sidebar.jsx`.
- Real-time tenant switching with role badges, React Query cache clearing, and create/join workspace shortcuts.

### 3. Nodemailer Removal & Email Queue — COMPLETED (v0.3.0)
- `nodemailer` dependency completely removed, achieving 0 high/critical vulnerabilities on `npm audit --omit=dev`.
- BullMQ email queue (`veriflow-emails`) with Resend driver and Mailpit dev driver.

### 4. Distributed Redis Rate Limiting & Health Probes — COMPLETED (v0.3.0)
- Redis store for `express-rate-limit` with production fail-closed semantics (503 on Redis outage for auth routes).
- Liveness (`/health`) and readiness (`/ready`) endpoints, graceful SIGTERM draining.

---

## Future Roadmap & Backlog

### 1. TaskFlow Core Capabilities
- Task board / Kanban integration per workspace.
- Granular task assignments, subtasks, and dependency graphs.
- Direct association between TaskFlow items and Workflow approval chains.

### 2. Enterprise Single Sign-On (SSO) & SCIM
- SAML 2.0 and OIDC integrations (Okta, Google Workspace, Azure AD) for enterprise tenants.
- SCIM v2 protocol endpoints for automated user provisioning and de-provisioning.

### 3. Granular RBAC Permissions Customizer
- Visual editor for dynamic custom roles within the Roles Matrix.
- Per-channel and per-workflow granular permission overrides.

### 4. Webhook Ingestion & Outbound Notifications
- Webhook trigger engine for incoming events (GitHub, Jira, Slack).
- Outbound webhook notifications with HMAC-SHA256 signature verification.
