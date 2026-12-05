# Veriflow API & WebSocket Contract Table

This document provides the full contract mapping between client-side API/WebSocket calls in `client/src` and backend routes/schemas in `server/src`.
All endpoints requiring authentication enforce `protect` and `tenantGuard` (via `x-org-id` header), with requests validated using strict Zod schemas.

## REST API Contract

| HTTP Method & Endpoint | Client File:Line | Backend Route & Schema | Payload / Parameters | Status |
|:---|:---|:---|:---|:---|
| **POST** `/api/auth/login` | `client/src/store/authStore.js:44`<br>`client/src/pages/Login.jsx:40` | `auth.routes.js`<br>`loginSchema` | `{ email, password }` | **OK** |
| **POST** `/api/auth/register` | `client/src/store/authStore.js:61`<br>`client/src/pages/Register.jsx:54` | `auth.routes.js`<br>`registerSchema` | `{ name, email, password }` (Strict: no orgName) | **OK** |
| **POST** `/api/auth/refresh` | `client/src/services/api.js:77`<br>`client/src/store/authStore.js:108` | `auth.routes.js`<br>Cookie + CSRF Check | Cookie: `veriflow_refresh_token` (also accepts legacy `orbit_refresh_token`), Header: `X-Requested-With` | **OK** |
| **POST** `/api/auth/logout` | `client/src/store/authStore.js:83` | `auth.routes.js`<br>Cookie + CSRF Check | Header: `X-Requested-With` | **OK** |
| **POST** `/api/auth/logout-all` | `client/src/pages/Settings.jsx:167` | `auth.routes.js`<br>`protect` + CSRF Check | Header: `Authorization`, `X-Requested-With` | **OK** |
| **GET** `/api/auth/sessions` | `client/src/pages/Settings.jsx:92` | `auth.routes.js`<br>`protect` | Header: `Authorization` | **OK** |
| **DELETE** `/api/auth/sessions/:id` | `client/src/pages/Settings.jsx:154` | `auth.routes.js`<br>`protect` | Params: `:id` (ObjectId) | **OK** |
| **POST** `/api/auth/verify-email` | `client/src/pages/VerifyEmail.jsx:45` | `auth.routes.js`<br>`verifyEmailSchema` | Body: `{ token }` | **OK** |
| **POST** `/api/auth/resend-verification` | `client/src/pages/CheckYourEmail.jsx:25` | `auth.routes.js`<br>`resendVerificationSchema` | Body: `{ email }` | **OK** |
| **POST** `/api/auth/forgot-password` | `client/src/pages/ForgotPassword.jsx:32` | `auth.routes.js`<br>`forgotPasswordSchema` | Body: `{ email }` | **OK** |
| **POST** `/api/auth/reset-password/:token` | `client/src/pages/ResetPassword.jsx:62` | `auth.routes.js`<br>`resetPasswordSchema` | Params: `:token`<br>Body: `{ password }` | **OK** |
| **POST** `/api/auth/change-password` | `client/src/pages/Settings.jsx:136` | `auth.routes.js`<br>`changePasswordSchema` | Body: `{ currentPassword, newPassword }` | **OK** |
| **GET** `/api/auth/me` | `client/src/store/authStore.js:82` | `auth.routes.js`<br>`protect` | Headers: `Authorization` | **OK** |
| **PATCH** `/api/auth/me` | `client/src/pages/Settings.jsx:34` | `auth.routes.js`<br>`updateProfileSchema` | Body: `{ name?, avatar?, delegatedTo?, delegationActive? }` | **OK** |
| **GET** `/api/auth/users` | `client/src/pages/Settings.jsx:21` | `auth.routes.js`<br>`tenantGuard` | Headers: `Authorization`, `x-org-id` | **OK** |
| **POST** `/api/organizations` | `client/src/pages/Onboarding.jsx:65` | `organization.routes.js`<br>`createOrgSchema` | Body: `{ name, slug }` | **OK** |
| **GET** `/api/organizations/mine` | `client/src/components/layout/WorkspaceSwitcher.jsx` | `organization.routes.js`<br>`protect` | Headers: `Authorization` | **OK** |
| **POST** `/api/organizations/:orgId/leave` | *Backend Route* | `organization.routes.js`<br>`protect` | Params: `:orgId` | **OK** |
| **GET** `/api/workflows` | `client/src/pages/Workflows.jsx:30`<br>`client/src/pages/Dashboard.jsx:43` | `workflow.routes.js`<br>`tenantGuard` | Query: `{ type?, status? }` | **OK** |
| **GET** `/api/workflows/:id` | `client/src/pages/WorkflowDetail.jsx:30` | `workflow.routes.js`<br>`workflowIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **POST** `/api/workflows` | `client/src/pages/CreateWorkflow.jsx:66` | `workflow.routes.js`<br>`createWorkflowSchema` | `{ title, description, type, priority, steps }` | **OK** |
| **POST** `/api/workflows/:id/approve` | `client/src/pages/WorkflowDetail.jsx:37` | `workflow.routes.js`<br>`approveStepSchema` | Params: `:id`<br>Body: `{ level, action, comment? }` | **OK** |
| **PATCH** `/api/workflows/:id/status` | `client/src/pages/WorkflowDetail.jsx:51` | `workflow.routes.js`<br>`updateStatusSchema` | Params: `:id`<br>Body: `{ status, comment? }` | **OK** |
| **GET** `/api/workflows/:id/email-action` | *Email Magic Link Target* | `workflow.routes.js`<br>`emailActionSchema` | Query: `{ token }` | **OK** |
| **POST** `/api/workflows/:id/email-action-confirm` | *Email Action Landing Page* | `workflow.routes.js`<br>`emailActionConfirmSchema` | Body: `{ token, comment? }` | **OK** |
| **GET** `/api/workflows/:workflowId/comments` | `client/src/components/CommentsPanel.jsx:26` | `comment.routes.js`<br>`workflowIdParamSchema` | Params: `:workflowId` (ObjectId) | **OK** |
| **POST** `/api/workflows/:workflowId/comments` | `client/src/components/CommentsPanel.jsx:33` | `comment.routes.js`<br>`createCommentSchema` | Params: `:workflowId`<br>Body: `{ message }` | **OK** |
| **PUT** `/api/workflows/:workflowId/comments/:commentId` | `client/src/components/CommentsPanel.jsx:47` | `comment.routes.js`<br>`updateCommentSchema` | Params: `:workflowId`, `:commentId`<br>Body: `{ message }` | **OK** |
| **DELETE** `/api/workflows/:workflowId/comments/:commentId` | `client/src/components/CommentsPanel.jsx:62` | `comment.routes.js`<br>`commentParamsSchema` | Params: `:workflowId`, `:commentId` | **OK** |
| **GET** `/api/orgs/:orgId/invites` | `client/src/pages/Members.jsx:20` | `invite.routes.js`<br>`tenantGuard` | Params: `:orgId` (ObjectId) | **OK** |
| **POST** `/api/orgs/:orgId/invite` | `client/src/pages/Dashboard.jsx:58`<br>`client/src/pages/Members.jsx:37` | `invite.routes.js`<br>`createInviteSchema` | Params: `:orgId`<br>Body: `{ email, role }` | **OK** |
| **POST** `/api/invites/:id/resend` | `client/src/pages/Members.jsx:53` | `invite.routes.js`<br>`inviteIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **PATCH** `/api/invites/:id/revoke` | `client/src/pages/Members.jsx:63` | `invite.routes.js`<br>`inviteIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/invites/:token/validate` | `client/src/pages/Join.jsx:30` | `invite.routes.js`<br>`inviteTokenParamSchema` | Params: `:token` (string) | **OK** |
| **POST** `/api/invites/accept` | `client/src/pages/Join.jsx:59`<br>`client/src/pages/Onboarding.jsx:106` | `invite.routes.js`<br>`acceptInviteSchema` | Body: `{ token }` | **OK** |
| **GET** `/api/calendar` | `client/src/store/calendarStore.js:14` | `event.routes.js`<br>`getEventsSchema` | Query: `{ startTime?, endTime?, type?, status? }` | **OK** |
| **POST** `/api/calendar` | `client/src/store/calendarStore.js:24` | `event.routes.js`<br>`createEventSchema` | `{ title, description?, startTime, endTime, type, attendees? }` | **OK** |
| **PUT** `/api/calendar/:id/status` | `client/src/store/calendarStore.js:35` | `event.routes.js`<br>`updateEventStatusSchema` | Params: `:id`<br>Body: `{ status }` | **OK** |
| **DELETE** `/api/calendar/:id` | `client/src/store/calendarStore.js:48` | `event.routes.js`<br>`eventIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/notifications` | `client/src/components/layout/Navbar.jsx:26` | `notification.routes.js`<br>`protect` | Headers: `Authorization` | **OK** |
| **PATCH** `/api/notifications/:id/read` | `client/src/components/layout/Navbar.jsx:34` | `notification.routes.js`<br>`notificationIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **PATCH** `/api/notifications/read-all` | `client/src/components/layout/Navbar.jsx:43` | `notification.routes.js`<br>`protect` | Headers: `Authorization` | **OK** |
| **GET** `/api/audit` | `client/src/pages/AuditLogs.jsx:22` | `audit.routes.js`<br>`getAuditLogsSchema` | Query: `{ action?, entityType?, page?, limit? }` | **OK** |
| **GET** `/api/communication/channels` | `client/src/store/communicationStore.js:23` | `channel.routes.js`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/channels` | `client/src/store/communicationStore.js:121` | `channel.routes.js`<br>`createChannelSchema` | `{ name, description?, type }` | **OK** |
| **POST** `/api/communication/channels/:id/join` | *Client joins via Socket `join_channel`* | `channel.routes.js`<br>`channelIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/communication/channels/:channelId/messages` | `client/src/store/communicationStore.js:36` | `channel.routes.js`<br>`channelIdParamSchema` | Params: `:channelId` (ObjectId) | **OK** |
| **POST** `/api/communication/channels/:channelId/messages` | `client/src/store/communicationStore.js:92` | `channel.routes.js`<br>`sendMessageSchema` | Params: `:channelId`<br>Body: `{ content }` | **OK** |
| **GET** `/api/communication/dm` | `client/src/store/communicationStore.js:63` | `dm.routes.js`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/dm/user/:userId` | `client/src/store/communicationStore.js:132` | `dm.routes.js`<br>`tenantGuard` | Params: `:userId` (ObjectId)<br>Body: `{}` | **OK** |
| **GET** `/api/communication/dm/:conversationId/messages` | `client/src/store/communicationStore.js:76` | `dm.routes.js`<br>`conversationIdParamSchema` | Params: `:conversationId` (ObjectId) | **OK** |
| **POST** `/api/communication/dm/:conversationId/messages` | `client/src/store/communicationStore.js:92` | `dm.routes.js`<br>`sendMessageSchema` | Params: `:conversationId`<br>Body: `{ content }` | **OK** |
| **GET** `/api/communication/announcements` | `client/src/store/communicationStore.js:101` | `announcement.routes.js`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/announcements` | `client/src/store/communicationStore.js:110` | `announcement.routes.js`<br>`createAnnouncementSchema` | `{ title, content, priority }` | **OK** |
| **GET** `/api/roles` | `client/src/pages/Roles.jsx:30` | `role.routes.js`<br>`restrictTo('ADMIN')` | Headers: `x-org-id` | **OK** |
| **POST** `/api/roles` | `client/src/pages/Roles.jsx:41` | `role.routes.js`<br>`createRoleSchema` | `{ name, description?, permissions }` | **OK** |
| **PATCH** `/api/roles/:id` | *N/A (Backend only / No client UI)* | `role.routes.js`<br>`updateRoleSchema` | Params: `:id`<br>Body: `{ name?, description?, permissions? }` | **OK** |
| **DELETE** `/api/roles/:id` | `client/src/pages/Roles.jsx:61` | `role.routes.js`<br>`deleteRoleSchema` | Params: `:id` (ObjectId) | **OK** |
| **POST** `/api/projects` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`createProjectSchema` | Body: `{ key, name, description?, leadId? }` (`ADMIN`/`MANAGER`) | **OK** |
| **GET** `/api/projects` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`listProjectsSchema` | Query: `{ status? }` | **OK** |
| **GET** `/api/projects/:id` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`projectIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **PATCH** `/api/projects/:id` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`updateProjectSchema` | Params: `:id`<br>Body: `{ name?, description?, leadId? }` (`ADMIN`/`MANAGER`) | **OK** |
| **POST** `/api/projects/:id/archive` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`projectIdParamSchema` | Params: `:id` (`ADMIN`/`MANAGER`) | **OK** |
| **POST** `/api/projects/:id/tasks` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`createTaskSchema` | Params: `:id`<br>Body: `{ title, description?, status?, priority?, assigneeId?, labels?, estimateHours?, dueDate? }` | **OK** |
| **GET** `/api/projects/:id/tasks` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`listTasksSchema` | Query: `{ status?, assigneeId?, priority?, label?, isBlocked?, dueBefore?, q?, sort?, cursor?, limit? }` | **OK** |
| **GET** `/api/projects/:id/blocker-graph` | *Backend Route (TaskFlow)* | `project.routes.ts`<br>`projectIdParamSchema` | Params: `:id` -> `{ nodes, edges, rootCauses, chains }` | **OK** |
| **GET** `/api/tasks/:id` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`taskIdParamSchema` | Params: `:id` (includes `isBlocked`, `blockedForHours`) | **OK** |
| **PATCH** `/api/tasks/:id` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`updateTaskSchema` | Params: `:id`<br>Body: `{ title?, description?, priority?, assigneeId?, labels?, estimateHours?, dueDate? }` | **OK** |
| **PATCH** `/api/tasks/:id/move` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`moveTaskSchema` | Params: `:id`<br>Body: `{ toStatus, beforeId?, afterId?, expectedVersion }` | **OK** |
| **DELETE** `/api/tasks/:id` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`taskIdParamSchema` | Soft archive (`ADMIN`, `MANAGER`, or `reporterId`) | **OK** |
| **POST** `/api/tasks/:id/blockers` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`addBlockerSchema` | Params: `:id`<br>Body: `{ blockerId }` | **OK** |
| **DELETE** `/api/tasks/:id/blockers/:blockerId` | *Backend Route (TaskFlow)* | `task.routes.ts`<br>`removeBlockerSchema` | Params: `:id`, `:blockerId` | **OK** |
| **GET** `/api/workload` | *Backend Route (TaskFlow)* | `workload.routes.ts`<br>`workloadQuerySchema` | Query: `{ weekStart? }` -> per-member weekly load | **OK** |
| **PATCH** `/api/organizations/members/:userId/capacity` | *Backend Route (TaskFlow)* | `organization.routes.js`<br>`updateCapacitySchema` | Params: `:userId`<br>Body: `{ capacityHours }` (`ADMIN`) | **OK** |

---

## WebSocket / Socket.io Contract

| Socket Event | Direction | Client File:Line | Backend Handler | Payload / Notes | Status |
|:---|:---|:---|:---|:---|:---|
| `connection` | Client -> Server | `client/src/lib/socket.js:11` | `server/src/socket.js:46` | Auth handshake `{ token }` verified via JWT | **OK** |
| `join_channel` | Client -> Server | `client/src/store/communicationStore.js:27` | `server/src/socket.js:80` | `channelId` (string). Verifies membership & org | **OK** |
| `leave_channel` | Client -> Server | *Client on navigation/unmount* | `server/src/socket.js:98` | `channelId` (string) | **OK** |
| `join_conversation` | Client -> Server | `client/src/store/communicationStore.js:67` | `server/src/socket.js:106` | `conversationId` (string). Verifies participants & org | **OK** |
| `leave_conversation` | Client -> Server | *Client on navigation/unmount* | `server/src/socket.js:124` | `conversationId` (string) | **OK** |
| `send_message` | Client -> Server | *Optional client socket emit* | `server/src/socket.js:132`<br>`socketSendMessageSchema` | `{ channelId, content }`. Validated & broadcast | **OK** |
| `send_direct_message` | Client -> Server | *Optional client socket emit* | `server/src/socket.js:161`<br>`socketSendDmSchema` | `{ conversationId, content }`. Validated & broadcast | **OK** |
| `typing_start` | Client -> Server | *Client typing indicator* | `server/src/socket.js:189`<br>`socketTypingSchema` | `{ channelId?, conversationId? }` | **OK** |
| `typing_end` | Client -> Server | *Client typing indicator* | `server/src/socket.js:206`<br>`socketTypingSchema` | `{ channelId?, conversationId? }` | **OK** |
| `new_channel_message` | Server -> Client | `client/src/components/layout/Sidebar.jsx:66`<br>`client/src/pages/Communication.jsx:39` | `server/src/socket.js:154` | Emitted to channel room on new message | **OK** |
| `new_direct_message` | Server -> Client | `client/src/components/layout/Sidebar.jsx:67`<br>`client/src/pages/Communication.jsx:44` | `server/src/socket.js:182` | Emitted to conversation room on new DM | **OK** |
| `join_project` | Client -> Server | *TaskFlow Realtime* | `server/src/socket.js`<br>`socketProjectSchema` | `{ projectId }`. Verifies org membership before joining `project_<id>` | **OK** |
| `leave_project` | Client -> Server | *TaskFlow Realtime* | `server/src/socket.js`<br>`socketProjectSchema` | `{ projectId }`. Leaves `project_<id>` | **OK** |
| `task_created` / `task_updated` / `task_moved` / `task_deleted` | Server -> Client | *TaskFlow Realtime* | `server/src/socket.js`<br>`emitProjectEvent` | Emitted to `project_<id>` after DB commit (`{ taskId, projectId, version, ... }`) | **OK** |

| `GET /api/tasks` | `protect, tenantGuard, validate(listOrgTasksSchema)` | Active org members | Org-wide task query (`isGated`, `healthBelow`, `status`, `assigneeId`, `priority`, `label`, `isBlocked`, `dueBefore`, `q`, `sort`, `isDecision`, `updatedAfter`, `cursor`, `limit`) | **OK** |
| `POST /api/tasks/:id/gate` | `protect, tenantGuard, restrictTo('ADMIN','MANAGER'), validate(addGateSchema)` | `ADMIN`, `MANAGER` | Attach `APPROVAL` workflow gate to task (`{ workflowId }`) | **OK** |
| `DELETE /api/tasks/:id/gate` | `protect, tenantGuard, restrictTo('ADMIN','MANAGER'), validate(taskIdParamSchema)` | `ADMIN`, `MANAGER` | Remove approval gate from task (`$unset: { gate: '' }`) | **OK** |
| `PATCH /api/tasks/:id/move` (`GATE_BLOCKED`) | `protect, tenantGuard, validate(moveTaskSchema)` | Active org members | Returns `409 GATE_BLOCKED` with `{ gateId, workflowId, workflowTitle, currentWorkflowStatus }` when moving gated unresolved task to `done` (checked after `409 VERSION_CONFLICT`) | **OK** |
