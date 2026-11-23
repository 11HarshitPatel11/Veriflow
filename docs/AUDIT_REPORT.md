# ORBIT Platform Architectural & Security Audit Report

**Auditor:** Senior Full-Stack Systems Auditor  
**Date of Audit:** November 22, 2026  
**Project:** ORBIT (Enterprise Workflow & Operations Platform)  
**Target Context:** Pre-merge audit prior to integrating "TaskFlow" project-management module  
**Mode:** READ-ONLY Verification  

---

# TABLE OF CONTENTS
1. [Executive Summary](#1-executive-summary)
2. [Task 1: Inventory](#task-1-inventory)
3. [Task 2: Backend Deep Dive](#task-2-backend-deep-dive)
   - 2.a Mongoose Models & Indexing Analysis
   - 2.b Complete Route Catalog & Middleware Chains
   - 2.c Middleware Pipeline & Order Verification
   - 2.d Authentication & Token Lifecycle
   - 2.e Multi-Tenancy & Data Isolation Analysis
   - 2.f Workflow Engine & Concurrency Analysis
   - 2.g Audit Logging & Immutability Analysis
   - 2.h Real-Time WebSocket Infrastructure
   - 2.i Cron Automation & Notification Delivery
   - 2.j Error Handling Architecture
   - 2.k Request Validation Coverage
   - 2.l Security Middleware Configuration
4. [Task 3: Frontend Deep Dive](#task-3-frontend-deep-dive)
   - Routing Table & Protection
   - Auth Store & HTTP Client
   - Pages & Component Inventory
   - React Query State Architecture
   - Zustand Stores
   - Design System & Component Library Assessment
5. [Task 4: Verification Checks & Diagnostics](#task-4-verification-checks--diagnostics)
6. [Task 5: Comprehensive Bug & Security Risk Register](#task-5-comprehensive-bug--security-risk-register)
7. [Task 6: UX / Auth Flow Journey Review](#task-6-ux--auth-flow-journey-review)
8. [TaskFlow Integration Architectural Recommendations](#taskflow-integration-architectural-recommendations)

---

# 1. Executive Summary

ORBIT is designed as a multi-tenant MERN application providing sequential approval workflows, incident tracking, internal communications (channels, direct messages, announcements), calendar management, and audit logging. 

While the system implements fundamental RBAC and multi-tenant partitioning in key workflow areas, **several architectural and security vulnerabilities must be resolved before merging the TaskFlow module**:
1. **Critical Sanitization Bypass:** `mongoSanitize()` and `xss()` are mounted *before* `express.json()`, rendering body sanitization completely inert.
2. **Critical Cross-Tenant IDOR:** Multiple modules (`calendar`, `channels`, `announcements`, `direct messaging`) allow client-supplied `x-org-id` headers without validating if the authenticated user is a member of that organization.
3. **Privilege Escalation in Email Actions:** `emailActionConfirm` hardcodes `userRole: 'ADMIN'` and defaults to `user.organizations[0]`, granting unrestricted administrator approval bypass to any user with an email confirmation token.
4. **WebSocket Multi-Tenancy Failure:** JWT authentication in `socket.js` expects `socket.user.orgId`, but token generation only signs `{ id }`, causing users to join `org_undefined` and leaking channel/DM broadcasts due to missing room authorization.
5. **Non-Atomic Workflow State Transitions:** State transitions rely on in-memory read-check-save operations without database-level concurrency control or optimistic locking, leaving approvals open to race conditions.
6. **Zero Zod Schema Enforcement:** Although `zod` and `validate.middleware.js` exist in the repository, neither is wired to any API endpoint.

---

# Task 1: Inventory

### 1.1 Directory Structure (Depth 3, excluding node_modules, .git, dist)

```
ORBIT/
├── .gitignore
├── README.md
├── WorkOS_Postman_Collection.json
├── client/
│   ├── .env
│   ├── .gitignore
│   ├── README.md
│   ├── eslint.config.js
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── postcss.config.js
│   ├── public/
│   │   └── vite.svg
│   ├── src/
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── assets/
│   │   │   └── react.svg
│   │   ├── components/
│   │   │   ├── CommentsPanel.jsx
│   │   │   └── layout/
│   │   │       ├── Layout.jsx
│   │   │       ├── Navbar.jsx
│   │   │       └── Sidebar.jsx
│   │   ├── index.css
│   │   ├── lib/
│   │   │   └── socket.js
│   │   ├── main.jsx
│   │   ├── pages/
│   │   │   ├── AuditLogs.jsx
│   │   │   ├── Calendar.jsx
│   │   │   ├── Communication.jsx
│   │   │   ├── CreateWorkflow.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Join.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Members.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── Roles.jsx
│   │   │   ├── Settings.jsx
│   │   │   ├── WorkflowDetail.jsx
│   │   │   └── Workflows.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   └── store/
│   │       ├── authStore.js
│   │       ├── calendarStore.js
│   │       └── communicationStore.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.js
└── server/
    ├── .env
    ├── index.js
    ├── package-lock.json
    ├── package.json
    ├── test-emails.js
    └── src/
        ├── index.js
        ├── socket.js
        ├── config/
        │   └── db.js
        ├── jobs/
        │   └── cron.js
        ├── middlewares/
        │   ├── auth.middleware.js
        │   ├── error.middleware.js
        │   └── validate.middleware.js
        ├── modules/
        │   ├── audit/
        │   │   ├── audit.controller.js
        │   │   ├── audit.model.js
        │   │   ├── audit.routes.js
        │   │   └── audit.service.js
        │   ├── auth/
        │   │   ├── auth.controller.js
        │   │   ├── auth.routes.js
        │   │   └── user.model.js
        │   ├── calendar/
        │   │   ├── event.controller.js
        │   │   ├── event.model.js
        │   │   └── event.routes.js
        │   ├── comment/
        │   │   ├── comment.controller.js
        │   │   ├── comment.model.js
        │   │   └── comment.routes.js
        │   ├── communication/
        │   │   ├── communication.routes.js
        │   │   ├── announcements/
        │   │   │   ├── announcement.controller.js
        │   │   │   ├── announcement.model.js
        │   │   │   └── announcement.routes.js
        │   │   ├── channels/
        │   │   │   ├── channel.controller.js
        │   │   │   ├── channel.model.js
        │   │   │   ├── channel.routes.js
        │   │   │   └── message.model.js
        │   │   └── dm/
        │   │       ├── conversation.model.js
        │   │       ├── directMessage.model.js
        │   │       ├── dm.controller.js
        │   │       └── dm.routes.js
        │   ├── invite/
        │   │   ├── invite.controller.js
        │   │   ├── invite.model.js
        │   │   ├── invite.routes.js
        │   │   └── invite.service.js
        │   ├── notification/
        │   │   ├── notification.controller.js
        │   │   ├── notification.model.js
        │   │   ├── notification.routes.js
        │   │   └── notification.service.js
        │   ├── organization/
        │   │   └── organization.model.js
        │   ├── role/
        │   │   ├── role.controller.js
        │   │   ├── role.model.js
        │   │   └── role.routes.js
        │   └── workflow/
        │       ├── workflow.controller.js
        │       ├── workflow.engine.js
        │       ├── workflow.model.js
        │       ├── workflow.routes.js
        │       └── workflow.service.js
        ├── services/
        │   ├── email.service.js
        │   └── emailTemplates.js
        └── utils/
            ├── generateToken.js
            └── logger.js
```

### 1.2 Environment, Tooling & Dependencies

- **Node Version:** `v24.11.1` (verified locally via `node -v`)
- **Package Manager:** `npm 11.6.2` (verified locally via `npm -v`)
- **Architecture Type:** Two separate folders (`client/` and `server/`) within a single Git repository. There is no root `package.json`, no npm/pnpm/yarn workspace configuration, and no monorepo tooling (Turborepo/Nx).
- **Docker:** NONE (`Dockerfile` or `docker-compose.yml` does not exist).
- **CI/CD:** NONE (`.github/workflows`, `.gitlab-ci.yml`, or similar pipelines do not exist).
- **Automated Tests:** NONE (No test runner, no test specs under either `client` or `server`).

#### Backend Dependencies (`server/package.json`)
```json
{
  "engines": { "node": ">=18.0.0" },
  "dependencies": {
    "axios": "^1.15.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.6",
    "dotenv": "^17.3.1",
    "express": "^4.18.2",
    "express-mongo-sanitize": "^2.2.0",
    "express-rate-limit": "^8.3.2",
    "helmet": "^8.1.0",
    "jsonwebtoken": "^9.0.3",
    "mongoose": "^8.0.0",
    "morgan": "^1.10.1",
    "node-cron": "^4.2.1",
    "nodemailer": "^8.0.5",
    "nodemon": "^3.1.14",
    "resend": "^6.12.2",
    "socket.io": "^4.8.3",
    "winston": "^3.19.0",
    "xss-clean": "^0.1.4",
    "zod": "^4.3.6"
  }
}
```

#### Frontend Dependencies (`client/package.json`)
```json
{
  "dependencies": {
    "@tanstack/react-query": "^5.90.21",
    "axios": "^1.13.6",
    "clsx": "^2.1.1",
    "date-fns": "^4.1.0",
    "framer-motion": "^12.38.0",
    "lucide-react": "^0.576.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "react-hot-toast": "^2.6.0",
    "react-router-dom": "^7.13.1",
    "socket.io-client": "^4.8.3",
    "tailwind-merge": "^3.5.0",
    "tailwind-scrollbar-hide": "^4.0.0",
    "zustand": "^5.0.11"
  },
  "devDependencies": {
    "@eslint/js": "^9.39.1",
    "@types/react": "^19.2.7",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^5.1.1",
    "autoprefixer": "^10.4.27",
    "eslint": "^9.39.1",
    "eslint-plugin-react-hooks": "^7.0.1",
    "eslint-plugin-react-refresh": "^0.4.24",
    "globals": "^16.5.0",
    "postcss": "^8.5.8",
    "tailwindcss": "^3.4.19",
    "vite": "^7.3.1"
  }
}
```

### 1.3 NPM Scripts

| Application | Script Name | Command | Purpose |
| :--- | :--- | :--- | :--- |
| **server** | `start` | `node src/index.js` | Starts Express server |
| **server** | `dev` | `nodemon src/index.js` | Starts server with live reload |
| **server** | `test` | `echo "Error: no test specified" && exit 1` | Placeholder (exits with code 1) |
| **client** | `dev` | `vite` | Starts Vite dev server |
| **client** | `build` | `vite build` | Production client bundle build |
| **client** | `lint` | `eslint .` | Runs ESLint analysis |
| **client** | `preview` | `vite preview` | Previews production build |

### 1.4 Environment Variables (Names Only)

#### Backend (`server/.env`)
`PORT`, `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `FRONTEND_URL`, `API_BASE_URL`, `LOG_LEVEL`  
*(Optional in code: `EMAIL_PROVIDER_API_KEY`, `APP_URL`, `VERCEL`)*

#### Frontend (`client/.env`)
`VITE_API_URL`, `VITE_NODE_ENV`

---

# Task 2: Backend Deep Dive

## 2.a Mongoose Models & Indexing Analysis

A total of **14 Mongoose models** exist across `server/src/modules`:

| Model | File Path | Primary Fields | `orgId` Present? | Defined Indexes |
| :--- | :--- | :--- | :--- | :--- |
| **AuditLog** | `server/src/modules/audit/audit.model.js` | `orgId`, `actorId`, `action`, `entityType`, `entityId`, `details`, `ipAddress`, `userAgent`, `createdAt` | **YES** (required) | `{ orgId: 1 }` |
| **User** | `server/src/modules/auth/user.model.js` | `name`, `email`, `password`, `organizations: [{ orgId, role }]`, `delegatedTo`, `delegationActive`, `isActive`, `resetPasswordToken`, `resetPasswordExpire` | **NO** (nested array) | `{ email: 1 }` (unique) |
| **Event** | `server/src/modules/calendar/event.model.js` | `orgId`, `title`, `description`, `type`, `startTime`, `endTime`, `timezone`, `createdBy`, `attendees`, `status`, `meetingLink`, `location`, `recurrence`, `reminders`, `visibility` | **YES** (required) | `{ orgId: 1, startTime: 1 }` |
| **Comment** | `server/src/modules/comment/comment.model.js` | `workflowId`, `orgId`, `authorId`, `message`, `isEdited`, `isDeleted`, `mentions` | **YES** (required) | `{ workflowId: 1 }` (Note: No compound index on `orgId`) |
| **Announcement** | `server/src/modules/communication/announcements/announcement.model.js` | `orgId`, `title`, `content`, `priority`, `createdBy`, `publishedAt`, `isPinned` | **YES** (required) | `{ orgId: 1, createdAt: -1 }` |
| **Channel** | `server/src/modules/communication/channels/channel.model.js` | `orgId`, `name`, `description`, `type`, `createdBy`, `members`, `admins` | **YES** (required) | `{ orgId: 1, name: 1 }` (unique) |
| **Message** | `server/src/modules/communication/channels/message.model.js` | `channelId`, `senderId`, `content`, `isEdited`, `isDeleted`, `isPinned` | **NO** (only `channelId`) | `{ channelId: 1, createdAt: -1 }` |
| **Conversation** | `server/src/modules/communication/dm/conversation.model.js` | `orgId`, `participants`, `lastMessage` | **YES** (required) | `{ participants: 1 }` (Note: No `orgId` index) |
| **DirectMessage** | `server/src/modules/communication/dm/directMessage.model.js` | `conversationId`, `senderId`, `content`, `isRead`, `readAt` | **NO** (only `conversationId`) | `{ conversationId: 1, createdAt: -1 }` |
| **Invite** | `server/src/modules/invite/invite.model.js` | `orgId`, `email`, `role`, `department`, `token`, `invitedBy`, `status`, `expiresAt`, `acceptedAt`, `usedByUserId` | **YES** (required) | `{ orgId: 1, email: 1 }`, `{ token: 1 }` (unique), `{ expiresAt: 1 }` |
| **Notification** | `server/src/modules/notification/notification.model.js` | `userId`, `orgId`, `message`, `type`, `link`, `isRead` | **YES** (required) | **NONE** (No index on `userId` or `orgId`) |
| **Organization** | `server/src/modules/organization/organization.model.js` | `name`, `description`, `integrations: { emailNotifications }`, `isActive` | **N/A** (Entity model) | `{ name: 1 }` (unique) |
| **Role** | `server/src/modules/role/role.model.js` | `orgId`, `name`, `description`, `permissions: [{ module, actions }]`, `isSystem` | **YES** (required) | `{ orgId: 1, name: 1 }` (unique) |
| **Workflow** | `server/src/modules/workflow/workflow.model.js` | `orgId`, `type`, `title`, `description`, `status`, `createdBy`, `assignedTo`, `metadata`, `approvalSteps: [{ level, role, status, approvedBy, approvedAt }]`, `history` | **YES** (required) | `{ orgId: 1 }` (Note: No compound index on `status`, `createdBy`, `assignedTo`, or `createdAt`) |

---

## 2.b Complete Route Catalog & Middleware Chains

| Router Prefix | Method | Path | Middleware Chain | Controller Function |
| :--- | :--- | :--- | :--- | :--- |
| `/api/auth` | `POST` | `/register` | *None* | `auth.controller.register` |
| `/api/auth` | `POST` | `/login` | *None* | `auth.controller.login` |
| `/api/auth` | `POST` | `/forgot-password` | *None* | `auth.controller.forgotPassword` |
| `/api/auth` | `POST` | `/reset-password/:token` | *None* | `auth.controller.resetPassword` |
| `/api/auth` | `GET` | `/me` | `protect` | `auth.controller.getMe` |
| `/api/auth` | `PATCH` | `/me` | `protect` | `auth.controller.updateProfile` |
| `/api/auth` | `GET` | `/users` | `protect` | `auth.controller.getOrgUsers` |
| `/api/auth` | `POST` | `/invite` | `protect`, `restrictTo('ADMIN','MANAGER','HR')` | `auth.controller.inviteUser` |
| `/api/workflows` | `POST` | `/` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `workflow.controller.createWorkflow` |
| `/api/workflows` | `GET` | `/` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `workflow.controller.getWorkflows` |
| `/api/workflows` | `GET` | `/:id` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `workflow.controller.getWorkflowById` |
| `/api/workflows` | `PATCH` | `/:id/status` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `workflow.controller.updateStatus` |
| `/api/workflows` | `POST` | `/:id/approve` | `protect`, `restrictTo('ADMIN','MANAGER','HR','FINANCE')` | `workflow.controller.approveStep` |
| `/api/workflows` | `GET` | `/:id/email-action` | *None* (Public token) | `workflow.controller.emailAction` |
| `/api/workflows` | `POST` | `/:id/email-action-confirm` | *None* (Public token) | `workflow.controller.emailActionConfirm` |
| `/api/workflows` | `GET` | `/:id/comments` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `comment.controller.getComments` |
| `/api/workflows` | `POST` | `/:id/comments` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `comment.controller.createComment` |
| `/api/workflows` | `PUT` | `/:id/comments/:commentId` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `comment.controller.editComment` |
| `/api/workflows` | `DELETE`| `/:id/comments/:commentId` | `protect`, `restrictTo('ADMIN','MANAGER','EMPLOYEE','HR','FINANCE')` | `comment.controller.deleteComment` |
| `/api/audit` | `GET` | `/` | `protect`, `restrictTo('ADMIN','HR')` | `audit.controller.getAuditLogs` |
| `/api/notifications` | `GET` | `/` | `protect` | `notification.controller.getMyNotifications` |
| `/api/notifications` | `PATCH` | `/read-all` | `protect` | `notification.controller.markAllAsRead` |
| `/api/notifications` | `PATCH` | `/:id/read` | `protect` | `notification.controller.markAsRead` |
| `/api/roles` | `POST` | `/` | `protect`, `restrictTo('ADMIN')` | `role.controller.createRole` |
| `/api/roles` | `GET` | `/` | `protect`, `restrictTo('ADMIN')` | `role.controller.getRoles` |
| `/api/roles` | `PATCH` | `/:id` | `protect`, `restrictTo('ADMIN')` | `role.controller.updateRole` |
| `/api/roles` | `DELETE`| `/:id` | `protect`, `restrictTo('ADMIN')` | `role.controller.deleteRole` |
| `/api/communication/channels` | `POST` | `/` | `protect` | `channel.controller.createChannel` |
| `/api/communication/channels` | `GET` | `/` | `protect` | `channel.controller.getChannels` |
| `/api/communication/channels` | `POST` | `/:channelId/join` | `protect` | `channel.controller.joinChannel` |
| `/api/communication/channels` | `GET` | `/:channelId/messages` | `protect` | `channel.controller.getMessages` |
| `/api/communication/channels` | `POST` | `/:channelId/messages` | `protect` | `channel.controller.sendMessage` |
| `/api/communication/dm` | `GET` | `/` | `protect` | `dm.controller.getConversations` |
| `/api/communication/dm` | `POST` | `/user/:userId` | `protect` | `dm.controller.getOrCreateConversation` |
| `/api/communication/dm` | `GET` | `/:conversationId/messages`| `protect` | `dm.controller.getDirectMessages` |
| `/api/communication/dm` | `POST` | `/:conversationId/messages`| `protect` | `dm.controller.sendDirectMessage` |
| `/api/communication/announcements`| `GET`| `/` | `protect` | `announcement.controller.getAnnouncements` |
| `/api/communication/announcements`| `POST`| `/` | `protect` | `announcement.controller.createAnnouncement` |
| `/api/communication/comments` | * | `/*` | *(Sub-router duplicate)* | `comment.controller.*` |
| `/api/calendar` | `POST` | `/` | `protect` | `event.controller.createEvent` |
| `/api/calendar` | `GET` | `/` | `protect` | `event.controller.getEvents` |
| `/api/calendar` | `PUT` | `/:id/status` | `protect` | `event.controller.updateEventStatus` |
| `/api/calendar` | `DELETE`| `/:id` | `protect` | `event.controller.deleteEvent` |
| `/api/invites` *(and `/api/orgs/:orgId/invites`)* | `GET` | `/:token/validate` | *None* (Public) | `invite.controller.validateToken` |
| `/api/invites` | `POST` | `/accept` | `protect` | `invite.controller.acceptInvite` |
| `/api/invites` *(and `/api/orgs/:orgId/invites`)* | `POST` | `/` | `protect`, `restrictTo('ADMIN')` | `invite.controller.inviteMember` |
| `/api/invites` *(and `/api/orgs/:orgId/invites`)* | `GET` | `/` | `protect`, `restrictTo('ADMIN')` | `invite.controller.getOrganizationInvites` |
| `/api/invites` *(and `/api/orgs/:orgId/invites`)* | `POST` | `/:id/resend` | `protect`, `restrictTo('ADMIN')` | `invite.controller.resendInvite` |
| `/api/invites` *(and `/api/orgs/:orgId/invites`)* | `PATCH`| `/:id/revoke` | `protect`, `restrictTo('ADMIN')` | `invite.controller.revokeInvite` |

---

## 2.c Middleware Pipeline & Order Verification

### Verbatim Section (`server/src/index.js` lines 24 to 66)
```javascript
const app = express();

// Security Middleware
app.use(helmet()); // Set security HTTP headers
app.use(mongoSanitize()); // Prevent NoSQL injection
app.use(xss()); // Prevent XSS attacks

const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: 200, // limit each IP to 200 requests per window
    message: 'Too many requests from this IP, please try again after 10 minutes'
});
app.use(limiter);

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invites', inviteRoutes);
app.use('/api/orgs/:orgId/invite', inviteRoutes);

app.get('/', (req, res) => {
    res.send('ORBIT API is running securely...');
});

// Use global error handling middleware
app.use(errorHandler);
```

### Critical Flaw in Execution Order:
In Express, middleware executes strictly sequentially. `mongoSanitize()` (line 28) and `xss()` (line 29) are mounted **before** `app.use(express.json())` (line 43). Because incoming request bodies have not been parsed when `mongoSanitize()` and `xss()` execute, `req.body` is `undefined`. Consequently, **no JSON request body in the entire application is ever sanitized against NoSQL injection or XSS**.

---

## 2.d Authentication & Token Lifecycle

### Token Issuance, Verification & Expiry
- **Issuance:** `server/src/utils/generateToken.js` calls `jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' })`.
  - **Defect:** `generateToken.js` hardcodes `'30d'`, ignoring `JWT_EXPIRES_IN=7d` defined in `server/.env`.
  - **Defect:** The token payload contains **only** `{ id }`. It does not contain `orgId` or `role`.
- **Verification:** `server/src/middlewares/auth.middleware.js` extracts `Bearer <token>` from the `Authorization` header and verifies it via `jwt.verify(token, process.env.JWT_SECRET)`.
- **Storage:** Stored in client `localStorage` (`localStorage.getItem('token')`).
- **Refresh Token:** **NONE.** No refresh token endpoint, database table, or rotation mechanism exists. When the 30-day token expires, the client's Axios response interceptor redirects to `/login`.
- **Password Hashing:** Implemented in `server/src/modules/auth/user.model.js` via Mongoose `pre('save')` hook:
  ```javascript
  userSchema.pre('save', async function (next) {
      if (!this.isModified('password')) return next();
      this.password = await bcrypt.hash(this.password, 12);
      next();
  });
  ```
- **Email Verification:** **NONE.** Users can log in immediately after registration without verifying their email address.
- **Account Lockout:** **NONE.** There is no tracking of failed login attempts or IP-level/account-level lockout mechanism for brute-force protection (only global rate limiting of 200 requests/10 min).
- **Password Reset:** Implemented via `forgotPassword` and `resetPassword` in `auth.controller.js`. Generates a 32-byte crypto hex token, stores the SHA-256 digest in `user.resetPasswordToken`, and sets a 10-minute expiry (`Date.now() + 10 * 60 * 1000`).

### Verbatim: `auth.middleware.js` (`server/src/middlewares/auth.middleware.js`)
```javascript
const jwt = require('jsonwebtoken');
const User = require('../modules/auth/user.model');

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id).select('-password');

        if (!req.user || !req.user.isActive) {
            return res.status(401).json({ message: 'User not found or inactive' });
        }

        next();
    } catch (error) {
        console.error(error);
        res.status(401).json({ message: 'Not authorized, token failed' });
    }
};

const restrictTo = (...roles) => {
    return (req, res, next) => {
        const orgId = req.headers['x-org-id'] || req.query.orgId || req.body.orgId;

        if (!orgId) {
            return res.status(400).json({ message: 'Organization ID is required in headers (x-org-id)' });
        }

        const userOrg = req.user.organizations.find(o => o.orgId.toString() === orgId.toString());

        if (!userOrg) {
            return res.status(403).json({ message: 'You do not belong to this organization' });
        }

        if (!roles.includes(userOrg.role)) {
            return res.status(403).json({ message: 'You do not have permission to perform this action' });
        }

        // Attach org information to req for convenience
        req.orgId = orgId;
        req.userRole = userOrg.role;
        next();
    };
};

module.exports = { protect, restrictTo };
```

### Verbatim: `login` & `register` (`server/src/modules/auth/auth.controller.js` lines 5 to 68)
```javascript
const register = async (req, res) => {
    const { name, email, password, orgName, role } = req.body;

    try {
        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Create or find organization if provided during registration
        // (Usually ADMIN creates orgs, but for demo we can allow this)
        let org;
        if (orgName) {
            org = await Organization.findOne({ name: { $regex: new RegExp("^" + orgName + "$", "i") } });
            if (!org) {
                org = await Organization.create({ name: orgName });
            }
        }

        const user = await User.create({
            name,
            email,
            password,
            organizations: org ? [{ orgId: org._id, role: role || 'ADMIN' }] : []
        });

        const populatedUser = await User.findById(user._id).populate('organizations.orgId');

        res.status(201).json({
            _id: populatedUser._id,
            name: populatedUser.name,
            email: populatedUser.email,
            organizations: populatedUser.organizations,
            token: generateToken(populatedUser._id)
        });

    } catch (error) {
        console.error('Registration Error:', error);
        res.status(500).json({ message: error.message });
    }

};

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email }).select('+password').populate('organizations.orgId');
        if (user && (await user.comparePassword(password))) {
            res.json({
                _id: user._id,
                name: user.name,
                email: user.email,
                organizations: user.organizations,
                token: generateToken(user._id)
            });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
```

---

## 2.e Multi-Tenancy & Data Isolation Analysis

### How `req.orgId` is Set
1. **In routes using `restrictTo`** (`server/src/middlewares/auth.middleware.js` lines 29-54):
   - Reads `req.headers['x-org-id'] || req.query.orgId || req.body.orgId`.
   - Checks `req.user.organizations.find(o => o.orgId.toString() === orgId.toString())`.
   - If found, assigns `req.orgId = orgId; req.userRole = userOrg.role;`.
2. **In routes using `protect` ONLY:**
   `req.orgId` is **never set by middleware**. The controllers fall back to:
   ```javascript
   const orgId = req.headers['x-org-id'] || req.user.organizations?.[0]?.orgId || req.user.organizations?.[0]?.orgId?._id;
   ```
   **CRITICAL VULNERABILITY:** In `event.controller.js` (lines 6, 56, 92, 116), `channel.controller.js` (lines 6, 28, 52, 73, 107), `announcement.controller.js` (lines 6, 33), `dm.controller.js` (lines 8, 25), and `notification.controller.js` (lines 6, 30), **the controllers read `x-org-id` directly from the header without checking if `req.user` is a member of that organization!**
   Any authenticated user can send `x-org-id: <VICTIM_ORG_ID>` to read and post calendar events, channels, messages, and announcements belonging to another tenant.

### Queries That Do NOT Filter by `orgId`
1. **`comment.controller.js` (line 105):**
   ```javascript
   const comment = await Comment.findById(commentId);
   ```
   Allows editing comments across organizations if the author ID matches.
2. **`comment.controller.js` (line 137):**
   ```javascript
   const comment = await Comment.findById(commentId);
   ```
   Allows deleting comments across organizations if the author ID matches or user has admin role.
3. **`dm.controller.js` (line 52 & 69):**
   ```javascript
   const conversation = await Conversation.findOne({ _id: conversationId, participants: req.user.id });
   const messages = await DirectMessage.find({ conversationId });
   ```
   Does not constrain conversations or messages by `orgId`. A user in multiple organizations can access conversation threads across organizational boundaries.
4. **`workflow.controller.js` (line 123 in `emailActionConfirm`):**
   ```javascript
   const mockReq = {
       ...
       orgId: user.organizations[0]?.orgId
   };
   ```
   Blindly takes `user.organizations[0]?.orgId`. If the workflow belongs to `organizations[1]`, the approval updates the workflow while logging the audit trail to the wrong tenant.

---

## 2.f Workflow Engine & Concurrency Analysis

### Verbatim: Workflow Engine Methods (`server/src/modules/workflow/workflow.service.js`)

#### `updateWorkflowStatus` (lines 47 to 89)
```javascript
const updateWorkflowStatus = async (workflowId, nextStatus, comment, user, req) => {
    const workflow = await Workflow.findById(workflowId);
    if (!workflow) throw new Error('Workflow not found');

    // Role check for multi-tenant (already done in middleware but good to be safe)
    if (workflow.orgId.toString() !== req.orgId.toString()) {
        throw new Error('Access denied');
    }

    // Validate state transition
    if (!validateTransition(workflow.type, workflow.status, nextStatus)) {
        throw new Error(`Invalid state transition from ${workflow.status} to ${nextStatus}`);
    }

    workflow.status = nextStatus;
    workflow.history.push({
        status: nextStatus,
        action: 'STATUS_CHANGE',
        actorId: user._id,
        comment
    });

    await workflow.save();

    await createAuditLog({
        orgId: workflow.orgId,
        actorId: user._id,
        action: 'UPDATE_STATUS',
        entityType: 'WORKFLOW',
        entityId: workflow._id,
        details: { oldStatus: workflow.status, newStatus: nextStatus },
        req
    });

    if (nextStatus === WorkflowStates.APPROVAL.SUBMITTED && workflow.type === 'APPROVAL') {
        const firstStep = workflow.approvalSteps.find(s => s.level === 1);
        if (firstStep) {
            await notifyRole(workflow.orgId, firstStep.role, `You have a pending approval request: ${workflow.title}`, `/workflows/${workflow._id}`, 'ACTION_REQUIRED', workflow, 1);
        }
    }

    return workflow;
};
```

#### `approveStep` (lines 91 to 182)
```javascript
const approveStep = async (workflowId, level, action, comment, user, req) => {
    const workflow = await Workflow.findById(workflowId);
    if (!workflow || workflow.type !== 'APPROVAL') {
        throw new Error('Workflow not found or not an approval type');
    }

    // Check if workflow is in SUBMITTED state
    if (workflow.status !== WorkflowStates.APPROVAL.SUBMITTED) {
        throw new Error('Workflow must be submitted before approval');
    }

    // Find the step
    const step = workflow.approvalSteps.find(s => s.level === level);
    if (!step) throw new Error('Approval level not found');

    if (step.status !== 'PENDING') {
        throw new Error('This level has already been processed');
    }

    // Check if previous levels are approved
    const previousSteps = workflow.approvalSteps.filter(s => s.level < level);
    if (previousSteps.some(s => s.status !== 'APPROVED')) {
        throw new Error('Previous approval levels must be approved first');
    }

    if (action === 'REJECT' && (!comment || comment.trim().length === 0)) {
        throw new Error('Rejection reason is required as a comment');
    }

    // Check role permission (req.userRole attached by middleware)
    if (req.userRole !== step.role && req.userRole !== 'ADMIN') {
        throw new Error(`Only users with role ${step.role} can approve at this level`);
    }

    // Update step
    step.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    step.approvedBy = user._id;
    step.approvedAt = new Date();

    workflow.history.push({
        status: workflow.status,
        action: step.status,
        actorId: user._id,
        comment: `Level ${level} ${step.status.toLowerCase()}: ${comment || ''}`
    });

    // Auto add comment for Approval/Rejection
    const autoMessage = action === 'APPROVE'
        ? `System: Approved by ${user.name}`
        : `System: Rejected by ${user.name} - Reason: ${comment}`;
        
    await Comment.create({
        workflowId: workflow._id,
        orgId: workflow.orgId,
        authorId: user._id,
        message: autoMessage
    });

    // Check if workflow should change final status
    if (step.status === 'REJECTED') {
        workflow.status = WorkflowStates.APPROVAL.REJECTED;
        await notifyUser(workflow.createdBy, workflow.orgId, `Your workflow "${workflow.title}" was rejected by ${user.name}.`, `/workflows/${workflow._id}`, 'WARNING', workflow, 'REJECT');
    } else {
        // Check if all steps are approved
        const allApproved = workflow.approvalSteps.every(s => s.status === 'APPROVED');
        if (allApproved) {
            workflow.status = WorkflowStates.APPROVAL.APPROVED;
            await notifyUser(workflow.createdBy, workflow.orgId, `Your workflow "${workflow.title}" was completely approved!`, `/workflows/${workflow._id}`, 'SUCCESS', workflow, 'APPROVE');
        } else {
            const nextStep = workflow.approvalSteps.find(s => s.level === level + 1);
            if (nextStep) {
                await notifyRole(workflow.orgId, nextStep.role, `You have a pending approval request: ${workflow.title}`, `/workflows/${workflow._id}`, 'ACTION_REQUIRED', workflow, level + 1);
            }
        }
    }

    await workflow.save();

    await createAuditLog({
        orgId: workflow.orgId,
        actorId: user._id,
        action: `LEVEL_${level}_${step.status}`,
        entityType: 'WORKFLOW',
        entityId: workflow._id,
        details: { level, action, stepStatus: step.status },
        req
    });

    return workflow;
};
```

### Concurrency & Race Condition Analysis
- **Non-Atomic Transitions:** Transitions are implemented via standard **read-check-save** (`findById` $\rightarrow$ JavaScript conditional evaluation $\rightarrow$ `workflow.save()`). Neither MongoDB transactions nor atomic find-and-modify queries (`findOneAndUpdate` with status preconditions) are utilized.
- **Simultaneous Approval Race:** If two approvers (or one approver double-clicking) send approval requests concurrently:
  1. Both threads read `step.status === 'PENDING'`.
  2. Both pass the role and previous-level checks.
  3. Both push history entries and call `Comment.create`.
  4. Both call `workflow.save()`. The second save overwrites the document without version checking (`__v` checks are bypassed unless specifically handled). Duplicate audit logs and comments are created.
- **Audit Log Status Bug (Line 78):**
  `workflow.status = nextStatus;` occurs before `createAuditLog` on line 78 (`details: { oldStatus: workflow.status, newStatus: nextStatus }`). `oldStatus` is evaluated *after* `workflow.status` has already been overwritten with `nextStatus`, causing `oldStatus === newStatus` in every audit log.

---

## 2.g Audit Logging & Immutability Analysis

### Verbatim: Audit Model (`server/src/modules/audit/audit.model.js`)
```javascript
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    orgId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Organization',
        required: true,
        index: true
    },
    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    action: {
        type: String,
        required: true
    },
    entityType: {
        type: String,
        enum: ['WORKFLOW', 'USER', 'ORGANIZATION'],
        required: true
    },
    entityId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },
    details: {
        type: mongoose.Schema.Types.Mixed
    },
    ipAddress: String,
    userAgent: String
}, {
    timestamps: { createdAt: true, updatedAt: false }
});

// Audit logs should be read-only (immutable)
auditLogSchema.pre('save', function (next) {
    if (!this.isNew) {
        throw new Error('Audit logs are immutable');
    }
    next();
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
```

### Immutability Verification
- **Mongoose Hook Limitations:** The `pre('save')` hook **only** intercepts `.save()` calls on existing documents. It does **not** intercept query-level operations (`updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, `findOneAndDelete`). Direct query updates on `AuditLog` bypass the hook.
- **API Surface:** There are no routes in `audit.routes.js` exposing update or delete operations (only `GET /api/audit` exists). Modifying audit records is not possible via the external HTTP API, but the database layer does not enforce strict immutability.

---

## 2.h Real-Time WebSocket Infrastructure

### Verbatim: `socket.js` (`server/src/socket.js`)
```javascript
const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

const initSocket = (server) => {
    io = socketIo(server, {
        cors: {
            origin: process.env.APP_URL || 'http://localhost:5173',
            methods: ['GET', 'POST']
        }
    });

    // Authentication Middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded; // { id, role, orgId, ... }
            next();
        } catch (err) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.user.id} in org: ${socket.user.orgId}`);

        // Join personal room for direct messages & notifications
        socket.join(`user_${socket.user.id}`);
        // Join org room for global announcements
        socket.join(`org_${socket.user.orgId}`);

        // Join specific channels
        socket.on('join_channel', (channelId) => {
            socket.join(`channel_${channelId}`);
            console.log(`User ${socket.user.id} joined channel ${channelId}`);
        });

        socket.on('leave_channel', (channelId) => {
            socket.leave(`channel_${channelId}`);
        });

        // Typing indicators
        socket.on('typing_start', ({ channelId, conversationId }) => {
            if (channelId) {
                socket.to(`channel_${channelId}`).emit('user_typing', { userId: socket.user.id, channelId });
            } else if (conversationId) {
                socket.to(`conversation_${conversationId}`).emit('user_typing', { userId: socket.user.id, conversationId });
            }
        });

        socket.on('typing_end', ({ channelId, conversationId }) => {
            if (channelId) {
                socket.to(`channel_${channelId}`).emit('user_stopped_typing', { userId: socket.user.id, channelId });
            } else if (conversationId) {
                socket.to(`conversation_${conversationId}`).emit('user_stopped_typing', { userId: socket.user.id, conversationId });
            }
        });

        // Conversations room
        socket.on('join_conversation', (conversationId) => {
             socket.join(`conversation_${conversationId}`);
        });

        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.user.id}`);
        });
    });

    return io;
};

const getIo = () => {
    if (!io) {
        throw new Error("Socket.io not initialized!");
    }
    return io;
};

module.exports = { initSocket, getIo };
```

### WebSocket Vulnerabilities
1. **Handshake `orgId` Undefined:** Line 22 sets `socket.user = decoded`. However, `generateToken.js` signs `{ id }` only. As a result, `socket.user.orgId` is `undefined`. Line 35 executes `socket.join('org_undefined')`. Users across all organizations join `org_undefined`, and targeted organization broadcasts fail.
2. **Missing Room Join Authorization:** Lines 38 and 65 allow any socket to emit `join_channel` or `join_conversation` with an arbitrary ID. The server joins the socket to the room without verifying whether the user is a member of that channel, conversation, or organization.
3. **Missing CORS Configuration Sync:** Line 9 references `process.env.APP_URL`, while `.env` defines `FRONTEND_URL`.

---

## 2.i Cron Automation & Notification Delivery

### Verbatim: `cron.js` (`server/src/jobs/cron.js`)
```javascript
const cron = require('node-cron');
const Workflow = require('../modules/workflow/workflow.model');
const { notifyRole } = require('../modules/notification/notification.service');
const logger = require('../utils/logger');
const { WorkflowStates } = require('../modules/workflow/workflow.engine');

const initCronJobs = () => {
    logger.info('🕒 Initializing Background Jobs...');

    // Runs every day at 09:00 AM to send reminders for pending approvals
    cron.schedule('0 9 * * *', async () => {
        logger.info('Running daily pending approvals reminder job...');
        try {
            // Find workflows that are submitted and waiting for approval
            const workflows = await Workflow.find({ status: WorkflowStates.APPROVAL.SUBMITTED });
            
            for (const workflow of workflows) {
                // Find the first pending step
                const pendingStep = workflow.approvalSteps.find(step => step.status === 'PENDING');
                if (pendingStep) {
                    await notifyRole(
                        workflow.orgId, 
                        pendingStep.role, 
                        `Reminder: You have a pending approval request: ${workflow.title}`, 
                        `/workflows/${workflow._id}`, 
                        'ACTION_REQUIRED', 
                        workflow, 
                        pendingStep.level
                    ).catch(err => logger.error(`Error notifying role in cron: ${err.message}`));
                }
            }
            logger.info('Daily pending approvals reminder job completed.');
        } catch (error) {
            logger.error(`Cron job failed: ${error.message}`);
        }
    });
};

module.exports = { initCronJobs };
```

### Email Service & Delivery Architecture
- **Active Mail Provider:** `nodemailer` connecting to Gmail SMTP (`smtp.gmail.com:587`). If `EMAIL_PROVIDER_API_KEY` is supplied, it switches to `Resend`.
- **Queuing & Retries:** **NONE.** Emails are dispatched synchronously inline during API requests or inside the cron loop. If the SMTP server times out or fails, the API request blocks or throws an uncaught exception. There is no job queue (BullMQ/Redis), dead letter queue, or retry mechanism.
- **N+1 Query Issue in Cron:** `Workflow.find({ status: 'SUBMITTED' })` executes a single query, but `notifyRole` within the loop queries `User.find({ 'organizations.orgId': orgId, 'organizations.role': role })` for every single workflow, producing an $O(N)$ database query spike every morning at 09:00 AM.

---

## 2.j Error Handling Architecture

### Central Error Handler (`server/src/middlewares/error.middleware.js`)
```javascript
const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
    logger.error(`${err.name}: ${err.message}`, { stack: err.stack, url: req.originalUrl, method: req.method, body: req.body });

    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;

    // Handle specific errors
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors).map(val => val.message).join(', ');
    } else if (err.code === 11000) {
        // Mongoose duplicate key
        statusCode = 400;
        message = 'Duplicate field value entered';
    } else if (err.name === 'CastError') {
        statusCode = 404;
        message = `Resource not found with id of ${err.value}`;
    }

    res.status(statusCode).json({
        success: false,
        message,
        stack: process.env.NODE_ENV === 'production' ? null : err.stack
    });
};

module.exports = errorHandler;
```
- **Controller Bypass:** Controllers throughout `server/src/modules` implement their own `try / catch` blocks and respond directly with `res.status(500).json({ message: error.message })` rather than forwarding errors via `next(error)`. The central error handler is bypassed for virtually all route failures.

---

## 2.k Request Validation Coverage

- **Zod Status:** `zod` is installed in `server/package.json` (`^4.3.6`).
- **Validation Middleware:** `server/src/middlewares/validate.middleware.js` defines a generic Zod validation wrapper:
  ```javascript
  const validate = (schema) => (req, res, next) => {
      try {
          schema.parse({ body: req.body, query: req.query, params: req.params });
          next();
      } catch (err) {
          return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
      }
  };
  ```
- **Route Application:** **ZERO routes** import or use `validate` or Zod. Request payloads across all 12 router files are unvalidated, relying solely on basic Mongoose model constraints.

---

## 2.l Security Middleware Configuration

Verbatim security configuration from `server/src/index.js` (lines 26-43):
```javascript
// Security Middleware
app.use(helmet()); // Set security HTTP headers
app.use(mongoSanitize()); // Prevent NoSQL injection
app.use(xss()); // Prevent XSS attacks

const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 mins
    max: 200, // limit each IP to 200 requests per window
    message: 'Too many requests from this IP, please try again after 10 minutes'
});
app.use(limiter);

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
}));
app.use(express.json());
```

---

# Task 3: Frontend Deep Dive

## 3.a Routing Table & Guards (`client/src/App.jsx`)

| Path | Page Component | Guard / Access Level |
| :--- | :--- | :--- |
| `/login` | `Login` | Public |
| `/register` | `Register` | Public |
| `/join` | `Join` | Public (Requires login/register to accept invite) |
| `/` | `Dashboard` | `ProtectedRoute` (Requires valid `token` in `authStore`) |
| `/workflows` | `Workflows` | `ProtectedRoute` |
| `/workflows/create` | `CreateWorkflow` | `ProtectedRoute` |
| `/workflows/:id` | `WorkflowDetail` | `ProtectedRoute` |
| `/audit` | `AuditLogs` | `ProtectedRoute` *(Sidebar filters display to `ADMIN`, `HR`, but route has no role guard)* |
| `/settings` | `Settings` | `ProtectedRoute` |
| `/roles` | `Roles` | `ProtectedRoute` *(Sidebar filters display to `ADMIN`, but route has no role guard)* |
| `/members` | `Members` | `ProtectedRoute` *(Sidebar filters display to `ADMIN`, `HR`, but route has no role guard)* |
| `/communication` | `Communication` | `ProtectedRoute` |
| `/calendar` | `Calendar` | `ProtectedRoute` |

---

## 3.b Auth Store & API Client

### Verbatim: `authStore.js` (`client/src/store/authStore.js`)
```javascript
import { create } from 'zustand';
import api from '../services/api';

const useAuthStore = create((set) => ({
    user: null,
    orgId: localStorage.getItem('orgId') || null,
    token: localStorage.getItem('token') || null,
    isLoading: true,

    login: async (email, password) => {
        const { data } = await api.post('/auth/login', { email, password });
        set({ user: data, token: data.token });
        localStorage.setItem('token', data.token);

        // Pick first organization by default if available
        if (data.organizations?.length > 0) {
            const defaultOrgId = data.organizations[0].orgId._id;
            set({ orgId: defaultOrgId });
            localStorage.setItem('orgId', defaultOrgId);
        }
    },

    register: async (name, email, password, orgName, role) => {
        const { data } = await api.post('/auth/register', { name, email, password, orgName, role });
        set({ user: data, token: data.token });
        localStorage.setItem('token', data.token);

        if (data.organizations?.length > 0) {
            const defaultOrgId = data.organizations[0].orgId._id;
            set({ orgId: defaultOrgId });
            localStorage.setItem('orgId', defaultOrgId);
        }
    },

    logout: () => {
        set({ user: null, token: null, orgId: null });
        localStorage.removeItem('token');
        localStorage.removeItem('orgId');
    },

    setOrg: (orgId) => {
        set({ orgId });
        localStorage.setItem('orgId', orgId);
    },

    checkAuth: async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                set({ isLoading: false });
                return;
            }
            const { data } = await api.get('/auth/me');
            set({ user: data, isLoading: false });
        } catch (error) {
            set({ user: null, token: null, isLoading: false });
        }
    },
}));

export default useAuthStore;
```

### Verbatim: `api.js` (`client/src/services/api.js`)
```javascript
import axios from 'axios';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Add request interceptor to include token and org-id
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    const orgId = localStorage.getItem('orgId');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (orgId) {
        config.headers['x-org-id'] = orgId;
    }

    return config;
});

// Add response interceptor to handle errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('orgId');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;
```

---

## 3.c Pages & Component Inventory

- **Pages (`client/src/pages`):**
  1. `AuditLogs.jsx`: Filterable audit trail table (actions, entity type, actor, IP).
  2. `Calendar.jsx`: Month, week, day views for meetings, leaves, and deadlines.
  3. `Communication.jsx`: Real-time chat (channels, direct messages, announcements, typing indicators).
  4. `CreateWorkflow.jsx`: Form for initiating Approval or Incident workflows.
  5. `Dashboard.jsx`: Metrics cards, recent activity feed, quick action links.
  6. `Join.jsx`: Token validation and acceptance page for organization invites.
  7. `Login.jsx`: Login form with demo account shortcuts.
  8. `Members.jsx`: Member directory and admin invite management table.
  9. `Register.jsx`: Account and organization creation form.
  10. `Roles.jsx`: Role-Based Access Control matrix editor.
  11. `Settings.jsx`: Profile editing and temporary approval delegation toggles.
  12. `WorkflowDetail.jsx`: Step timeline, approve/reject controls, incident state updater.
  13. `Workflows.jsx`: Filterable list of approval requests and incidents.
- **Components (`client/src/components`):**
  1. `CommentsPanel.jsx`: Embedded workflow discussion thread with @mentions.
  2. `layout/Layout.jsx`: Master app layout wrapper with responsive drawer.
  3. `layout/Navbar.jsx`: Search bar, org role badge, unread notifications dropdown.
  4. `layout/Sidebar.jsx`: Navigation menu with real-time unread badges.

---

## 3.d State Architecture & React Query Usage

### React Query v5 Usage & Deprecation Warning
- React Query is utilized in `main.jsx`, `Dashboard.jsx`, `Workflows.jsx`, `WorkflowDetail.jsx`, `AuditLogs.jsx`, `Navbar.jsx`, and `CommentsPanel.jsx`.
- **Query Keys in Use:**
  - `['workflows']`
  - `['workflow', id]`
  - `['comments', workflowId]`
  - `['auditLogs']`
  - `['notifications']`
- **v5 Syntax Issue:** Mutations in `WorkflowDetail.jsx` (lines 41, 55), `Navbar.jsx` (lines 33, 44), and `CommentsPanel.jsx` (lines 32, 46, 61) call `queryClient.invalidateQueries(['workflow', id])` passing an array directly. In TanStack Query v5, `invalidateQueries` requires an options object: `queryClient.invalidateQueries({ queryKey: ['workflow', id] })`.

### Zustand Stores
1. **`authStore.js`:** Holds `user`, `orgId`, `token`, `isLoading`, and methods `login`, `register`, `logout`, `setOrg`, `checkAuth`.
2. **`calendarStore.js`:** Holds `events`, `loading`, and methods `fetchEvents`, `createEvent`, `updateEventStatus`, `deleteEvent`.
3. **`communicationStore.js`:** Holds `activeTab`, `activeItem`, `channels`, `conversations`, `announcements`, `messages`, `unreadCounts`, and chat operations.

### Tailwind Design System & UI Libraries
- **Design Tokens:** `client/tailwind.config.js` defines an extended `primary` palette (sky blue shades 50–950). It does **not** define a full semantic token system (e.g., semantic surface, border, text variables).
- **Hardcoded Colors:** Pages heavily mix hardcoded classes (`slate-900`, `slate-950`, `slate-800`, `slate-700`, `indigo-600`, `emerald-500`, `red-500`) directly in JSX.
- **Component Libraries:** **NONE.** No UI library (such as shadcn/ui, Radix, or Headless UI) is used. All modals, dropdowns, and form elements are custom-built.

---

# Task 4: Verification Checks & Diagnostics

### Actual Test & Lint Command Outputs

#### 1. Server NPM Audit (`npm --prefix server audit`)
```
28 vulnerabilities (3 low, 9 moderate, 14 high, 2 critical)
- CRITICAL: proxy-addr vulnerable to IP spoofing via IPv4-mapped IPv6 trust subnet (GHSA-jqcg-44mw-7w3h)
- HIGH: axios prototype pollution gadgets & authentication bypass (GHSA-w9j2-pvgh-6h63, GHSA-pmwg-cvhr-8vh7)
- HIGH: ws uninitialized memory disclosure & DoS (GHSA-58qx-3vcg-4xpx, GHSA-96hv-2xvq-fx4p)
- HIGH: path-to-regexp backtracking regular expressions (GHSA-9wv6-86v2-598j)
- HIGH: zod collection memory exhaustion (GHSA-mrhx-c7xc-m3w5)
```

#### 2. Client NPM Audit (`npm --prefix client audit`)
```
23 vulnerabilities (2 low, 5 moderate, 16 high)
- HIGH: react-router arbitrary constructor injection & XSS (GHSA-49rj-9fvp-4h2h, GHSA-8646-j5j9-6r62)
- HIGH: vite path traversal & arbitrary file read via dev server websocket (GHSA-4w7w-66w2-5vf9, GHSA-p9ff-h696-f583)
- HIGH: axios vulnerabilities matching server
- HIGH: ws & zod vulnerabilities matching server
```

#### 3. Server Tests (`npm --prefix server test`)
```
> server@1.0.0 test
> echo "Error: no test specified" && exit 1

"Error: no test specified" 
Command exited with code 1.
```

#### 4. Client Lint (`npm --prefix client run lint`)
```
> client@0.0.0 lint
> eslint .

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Calendar.jsx
    8:55  error  'addDays' is defined but never used
    8:73  error  'parseISO' is defined but never used
   72:17  error  'err' is defined but never used
  182:46  error  'i' is defined but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Communication.jsx
   92:17  error  'e' is defined but never used
  117:17  error  'e' is defined but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Dashboard.jsx
  20:41  error  'Icon' is defined but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Members.jsx
  22:18  error    'error' is defined but never used
  31:8   warning  React Hook useEffect has a missing dependency: 'fetchInvites'

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Roles.jsx
  27:18  error  'error' is defined but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\WorkflowDetail.jsx
  23:11  error  'navigate' is assigned a value but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\pages\Workflows.jsx
  24:13  error  Calling setState synchronously within an effect can trigger cascading renders (react-hooks/set-state-in-effect)

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\store\authStore.js
  55:18  error  'error' is defined but never used

c:\Users\Harshit Patel\Desktop\ORBIT\client\src\store\calendarStore.js
  4:39  error  'get' is defined but never used

✖ 14 problems (13 errors, 1 warning)
Command exited with code 1.
```

#### 5. Client Build (`npm --prefix client run build`)
```
> client@0.0.0 build
> vite build

✓ 2211 modules transformed.
dist/index.html                   0.93 kB │ gzip:   0.47 kB
dist/assets/index-BkY7OYaw.css   42.36 kB │ gzip:   7.68 kB
dist/assets/react-BQDRdPW7.js    48.26 kB │ gzip:  17.06 kB
dist/assets/vendor-BjRhRnws.js   48.88 kB │ gzip:  19.30 kB
dist/assets/index-BZdeuZs5.js   431.71 kB │ gzip: 123.26 kB
✓ built in 31.71s
Command exited with code 0.
```

#### 6. Runtime Health Check
- **Database:** MongoDB active on `localhost:27017/orbit`.
- **Backend Server:** Port 5000 responds with `HTTP/1.1 200 OK` (`ORBIT API is running securely...`).
- **Frontend Server:** Port 5173 responds with `HTTP/1.1 200 OK` (Vite dev server active).

---

# Task 5: Comprehensive Bug & Security Risk Register

| ID | Severity | Area | File:Line | Problem Description | Suggested Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | **CRITICAL** | Security | `server/src/index.js:28-43` | `mongoSanitize()` and `xss()` are mounted before `express.json()`. `req.body` is `undefined` when sanitizers execute, providing zero protection against NoSQL injection or XSS. | Move `app.use(express.json())` above `mongoSanitize()` and `xss()`. |
| **SEC-02** | **CRITICAL** | Multi-Tenancy / IDOR | `server/src/modules/calendar/event.controller.js:6` | `createEvent`, `getEvents`, `updateEventStatus`, and `deleteEvent` trust `req.headers['x-org-id']` without verifying if `req.user` is a member of that organization. | Apply `restrictTo(...)` middleware or verify membership in `req.user.organizations`. |
| **SEC-03** | **CRITICAL** | Multi-Tenancy / IDOR | `server/src/modules/communication/channels/channel.controller.js:6,28` | Channel creation, listing, and messaging use `req.headers['x-org-id']` without verifying user membership in that tenant. | Enforce organization membership verification on all channel routes. |
| **SEC-04** | **CRITICAL** | Multi-Tenancy / IDOR | `server/src/modules/communication/announcements/announcement.controller.js:6,33` | Any authenticated user can read or create announcements in any organization by passing `x-org-id` in the request header. | Restrict announcement creation to `ADMIN` and verify org membership for retrieval. |
| **SEC-05** | **CRITICAL** | Auth / Privilege Escalation | `server/src/modules/workflow/workflow.controller.js:123-130` | `emailActionConfirm` constructs a mock request with hardcoded `userRole: 'ADMIN'` and `orgId: user.organizations[0]?.orgId`, bypassing step role checks and matching the wrong org if multi-org. | Look up the user's actual role in the workflow's specific `orgId`. Verify the token against the workflow's pending step. |
| **SEC-06** | **HIGH** | WebSockets | `server/src/socket.js:35` | `socket.join('org_' + socket.user.orgId)` joins `org_undefined` because `generateToken` only signs `{ id }`. All org broadcasts leak or fail. | Sign `{ id, orgId }` in the token or query the user document during the socket handshake. |
| **SEC-07** | **HIGH** | WebSockets / IDOR | `server/src/socket.js:38,65` | `socket.on('join_channel')` and `join_conversation` do not verify whether the connected user belongs to that channel or conversation. Any user can eavesdrop on private DMs and internal channels. | Validate user membership in `Channel` and `Conversation` before calling `socket.join()`. |
| **SEC-08** | **HIGH** | Concurrency / Data Integrity | `server/src/modules/workflow/workflow.service.js:91-182` | `approveStep` performs non-atomic read-check-save. Concurrent approval requests cause race conditions, duplicate comments, and conflicting workflow status. | Use atomic `Workflow.findOneAndUpdate({ _id, 'approvalSteps.level': level, 'approvalSteps.status': 'PENDING' }, ...)` or Mongoose document versioning (`optimisticConcurrency: true`). |
| **SEC-09** | **HIGH** | Input Validation | `server/src/middlewares/validate.middleware.js:1` | Zod validation middleware exists but is not attached to any route in the application. Invalid types and payload sizes are accepted by endpoints. | Define Zod schemas for all request bodies/params and apply `validate(schema)` across all router endpoints. |
| **SEC-10** | **HIGH** | Dependencies / CVEs | `server/package.json`, `client/package.json` | 28 server vulnerabilities and 23 client vulnerabilities, including critical IP spoofing in `proxy-addr` and high-severity prototype pollution in `axios`. | Run `npm audit fix` and upgrade `express`, `axios`, `nodemailer`, `ws`, and `react-router-dom` to patched versions. |
| **SEC-11** | **HIGH** | Front-End Data Fetching | `client/src/pages/WorkflowDetail.jsx:41,55` | TanStack Query v5 `invalidateQueries(['workflow', id])` uses deprecated/unsupported v4 array syntax, causing query invalidation to fail silently after mutations. | Update calls to `queryClient.invalidateQueries({ queryKey: ['workflow', id] })`. |
| **BUG-12** | **MED** | Multi-Tenancy / IDOR | `server/src/modules/comment/comment.controller.js:105,137` | `editComment` and `deleteComment` look up comments using `Comment.findById(commentId)` without verifying `orgId: req.orgId`. | Query `Comment.findOne({ _id: commentId, orgId: req.orgId })`. |
| **BUG-13** | **MED** | Multi-Tenancy / IDOR | `server/src/modules/communication/dm/dm.controller.js:52` | `getDirectMessages` does not filter by `orgId`. A user with conversations across multiple orgs can access cross-org message histories. | Include `orgId: req.orgId` in `Conversation.findOne`. |
| **BUG-14** | **MED** | Audit Logging | `server/src/modules/workflow/workflow.service.js:78` | `workflow.status = nextStatus` occurs before `createAuditLog`, resulting in `oldStatus === newStatus` in audit logs for status transitions. | Capture `const oldStatus = workflow.status;` before mutating `workflow.status`. |
| **BUG-15** | **MED** | Database Indexing | `server/src/modules/workflow/workflow.model.js:63` | `Workflow` only indexes `orgId`. Frequent queries on `status`, `createdBy`, and `assignedTo` perform unindexed collection scans. | Add compound index `workflowSchema.index({ orgId: 1, status: 1, createdAt: -1 })`. |
| **BUG-16** | **MED** | Architecture / Dead Code | `server/src/modules/auth/auth.routes.js:14` | Two conflicting invite implementations exist: `auth.controller.inviteUser` (`/api/auth/invite`) and `invite.controller.inviteMember` (`/api/invites`). | Deprecate `/api/auth/invite` and standardize on `server/src/modules/invite`. |
| **BUG-17** | **MED** | Token Configuration | `server/src/utils/generateToken.js:5` | Hardcodes `expiresIn: '30d'` instead of referencing `process.env.JWT_EXPIRES_IN`. | Use `process.env.JWT_EXPIRES_IN || '7d'`. |
| **BUG-18** | **MED** | Error Handling | `server/src/modules/*/*.controller.js` | Controllers catch errors and respond directly with `res.status(500).json(...)`, bypassing `error.middleware.js` and preventing centralized logging/formatting. | Forward caught errors using `next(error)`. |
| **BUG-19** | **LOW** | Code Quality / CI | `client/src/pages/*.jsx` | 13 ESLint errors (`no-unused-vars`, `react-hooks/set-state-in-effect`) prevent clean automated builds and lint checks. | Fix unused variables and remove synchronous `setState` in `Workflows.jsx` effect. |
| **UX-20** | **LOW** | Frontend Architecture | `client/src/store/authStore.js:37` | `authStore.setOrg` exists but is never invoked by any UI component. Users belonging to multiple organizations have no way to switch active orgs. | Add an Organization Switcher dropdown component to `Navbar.jsx`. |

---

# Task 6: UX / Auth Flow Journey Review

A trace of the user journey through registration, login, invitation acceptance, and organization switching reveals several broken edge cases:

### 1. Registration (`Register.jsx` $\rightarrow$ `/api/auth/register`)
- **Working:** User submits name, email, password, and organization name. Backend creates the organization (or matches existing by case-insensitive name) and assigns the user as `ADMIN`.
- **Edge Case / Flaw:** If an invited user registers through the normal `/register` page without using their invite token, they inadvertently create a duplicate or new organization rather than joining the organization that invited them.
- **UX Issue:** No password confirmation field or password strength indicator is present on the form.

### 2. Login (`Login.jsx` $\rightarrow$ `/api/auth/login`)
- **Working:** Validates credentials, saves token to `localStorage`, and sets `orgId` in `authStore` to `organizations[0].orgId._id`.
- **Edge Case / Flaw:** If a user belongs to multiple organizations, login **always defaults to the first organization** (`organizations[0]`). If the user was active in organization B on another device or prior session, that preference is lost.
- **Edge Case / Flaw:** If `data.organizations` is empty, `localStorage.getItem('orgId')` remains `null`. The user enters the dashboard with no active organization, causing subsequent API calls to fail with `400 Organization ID is required`.

### 3. Invitation Acceptance (`Join.jsx` $\rightarrow$ `/api/invites/accept`)
- **Working:** The invitation link (`/join?token=...`) validates the token and displays the organization name and assigned role.
- **Flaw 1 (Stale OrgId after Joining):** When an authenticated user clicks "Accept Invitation", `Join.jsx` calls `api.post('/invites/accept', { token })`, displays a success toast, calls `checkAuth()`, and redirects to `/`. However, **`checkAuth()` only updates `user`; it does not update `orgId` in `authStore` or `localStorage`!** The user's active `orgId` remains set to their previous organization or `null`. When redirected to the dashboard, they still see their old organization's data instead of the organization they just joined.
- **Flaw 2 (Case-Sensitivity Email Mismatch):** `Join.jsx` compares `user.email.toLowerCase() !== inviteData.email.toLowerCase()`. If a user is logged in with a different email, they are blocked from accepting. While secure, the UI forces them to log out and log in again manually instead of offering an automated switch-account workflow.

### 4. Organization Switching
- **Broken / Missing Implementation:** Although the backend supports users having multiple memberships (`user.organizations: [{ orgId, role }]`) and `authStore.js` includes a `setOrg(orgId)` action, **there is no organization switcher component anywhere in the UI**.
- `Navbar.jsx` displays `role @ orgName` as plain static text.
- `Sidebar.jsx` hardcodes role checks to `user?.organizations?.[0]?.role`, completely ignoring the currently selected `orgId`. A user who is an Admin in Org 2 but an Employee in Org 1 will never see the Admin sidebar links because `user.organizations[0]` evaluates to Employee.

---

# TaskFlow Integration Architectural Recommendations

Before merging the **TaskFlow** project-management module into ORBIT, the following foundational refactoring must be completed:

1. **Unify Multi-Tenant Middleware:** Create a mandatory `tenantGuard` middleware that runs on all authenticated routes, validates `req.headers['x-org-id']` against `req.user.organizations`, and attaches `req.orgId` and `req.userRole` consistently. Do not leave tenant extraction to individual controller functions.
2. **Fix Body Sanitization Order:** Reorder `server/src/index.js` so `express.json()` is registered before `mongoSanitize()` and `xss()`.
3. **Atomic State Machine for Tasks & Workflows:** Ensure TaskFlow task state transitions use atomic database conditions (`findOneAndUpdate({ _id, status: currentStatus }, { $set: { status: nextStatus } })`) to prevent race conditions during concurrent user actions.
4. **Implement UI Organization Switcher:** Implement an organization selector in `Navbar.jsx` that updates `orgId` in `authStore`, resets React Query cache (`queryClient.clear()`), and updates Socket.io room subscriptions.
5. **Enforce Zod Validation:** Wire Zod schemas into all route declarations to validate task assignments, milestone deadlines, and status transitions before controller execution.
6. **Synchronize WebSocket Handshake:** Update `generateToken.js` to embed active `orgId` or fetch the active membership during `io.use()` handshake so socket rooms partition cleanly by tenant.
