# ORBIT API & WebSocket Contract Table

This document provides the full contract mapping between client-side API/WebSocket calls in `client/src` and backend routes/schemas in `server/src`.
All endpoints requiring authentication enforce `protect` and `tenantGuard` (via `x-org-id` header), with requests validated using strict Zod schemas.

## REST API Contract

| HTTP Method & Endpoint | Client File:Line | Backend Route & Schema | Payload / Parameters | Status |
|:---|:---|:---|:---|:---|
| **POST** `/api/auth/login` | `client/src/store/authStore.js:28` | `auth.routes.js:10`<br>`loginSchema` | `{ email, password }` | **OK** |
| **POST** `/api/auth/register` | `client/src/store/authStore.js:46` | `auth.routes.js:11`<br>`registerSchema` | `{ name, email, password, orgName? }` | **OK** |
| **GET** `/api/auth/me` | `client/src/store/authStore.js:82` | `auth.routes.js:12`<br>`protect` (No body schema) | Headers: `Authorization` | **OK** |
| **PATCH** `/api/auth/me` | `client/src/pages/Settings.jsx:34` | `auth.routes.js:13`<br>`updateMeSchema` | `{ name?, avatar? }` | **OK** |
| **GET** `/api/auth/users` | `client/src/pages/Settings.jsx:21` | `auth.routes.js:14`<br>`tenantGuard` (No body schema) | Headers: `Authorization`, `x-org-id` | **OK** |
| **POST** `/api/auth/forgot-password` | *N/A (Backend only / No client UI)* | `auth.routes.js:15`<br>`forgotPasswordSchema` | `{ email }` | **OK** |
| **POST** `/api/auth/reset-password` | *N/A (Backend only / No client UI)* | `auth.routes.js:16`<br>`resetPasswordSchema` | `{ token, newPassword }` | **OK** |
| **GET** `/api/workflows` | `client/src/pages/Workflows.jsx:30`<br>`client/src/pages/Dashboard.jsx:43` | `workflow.routes.js:16`<br>`tenantGuard` | Query: `{ type?, status? }` | **OK** |
| **GET** `/api/workflows/:id` | `client/src/pages/WorkflowDetail.jsx:30` | `workflow.routes.js:17`<br>`workflowIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **POST** `/api/workflows` | `client/src/pages/CreateWorkflow.jsx:66` | `workflow.routes.js:15`<br>`createWorkflowSchema` | `{ title, description, type, priority, steps }` | **OK** |
| **POST** `/api/workflows/:id/approve` | `client/src/pages/WorkflowDetail.jsx:37` | `workflow.routes.js:18`<br>`approveWorkflowSchema` | Params: `:id`<br>Body: `{ level, action, comment? }` | **OK** |
| **PATCH** `/api/workflows/:id/status` | `client/src/pages/WorkflowDetail.jsx:51` | `workflow.routes.js:21`<br>`updateWorkflowStatusSchema` | Params: `:id`<br>Body: `{ status, comment? }` | **OK** |
| **GET** `/api/workflows/email-action` | *Email Magic Link Target* | `workflow.routes.js:19`<br>`emailActionQuerySchema` | Query: `{ token }` | **OK** |
| **POST** `/api/workflows/email-action/confirm` | *Email Action Landing Page* | `workflow.routes.js:20`<br>`emailActionConfirmSchema` | Body: `{ token, comment? }` | **OK** |
| **GET** `/api/workflows/:workflowId/comments` | `client/src/components/CommentsPanel.jsx:26` | `comment.routes.js:14`<br>`workflowIdParamSchema` | Params: `:workflowId` (ObjectId) | **OK** |
| **POST** `/api/workflows/:workflowId/comments` | `client/src/components/CommentsPanel.jsx:33` | `comment.routes.js:15`<br>`createCommentSchema` | Params: `:workflowId`<br>Body: `{ message }` | **OK** |
| **PUT** `/api/workflows/:workflowId/comments/:commentId` | `client/src/components/CommentsPanel.jsx:47` | `comment.routes.js:16`<br>`updateCommentSchema` | Params: `:workflowId`, `:commentId`<br>Body: `{ message }` | **OK** |
| **DELETE** `/api/workflows/:workflowId/comments/:commentId` | `client/src/components/CommentsPanel.jsx:62` | `comment.routes.js:17`<br>`commentParamsSchema` | Params: `:workflowId`, `:commentId` | **OK** |
| **GET** `/api/orgs/:orgId/invites` | `client/src/pages/Members.jsx:20` | `invite.routes.js:13`<br>`tenantGuard` | Params: `:orgId` (ObjectId) | **OK** |
| **POST** `/api/orgs/:orgId/invite` | `client/src/pages/Dashboard.jsx:58`<br>`client/src/pages/Members.jsx:37` | `invite.routes.js:14`<br>`createInviteSchema` | Params: `:orgId`<br>Body: `{ email, role }` | **OK** |
| **POST** `/api/invites/:id/resend` | `client/src/pages/Members.jsx:53` | `invite.routes.js:15`<br>`inviteIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **PATCH** `/api/invites/:id/revoke` | `client/src/pages/Members.jsx:63` | `invite.routes.js:16`<br>`inviteIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/invites/:token/validate` | `client/src/pages/Join.jsx:30` | `invite.routes.js:9`<br>`inviteTokenParamSchema` | Params: `:token` (string) | **OK** |
| **POST** `/api/invites/accept` | `client/src/pages/Join.jsx:59` | `invite.routes.js:10`<br>`acceptInviteSchema` | Body: `{ token }` | **OK** |
| **GET** `/api/calendar` | `client/src/store/calendarStore.js:14` | `event.routes.js:13`<br>`getEventsSchema` | Query: `{ startTime?, endTime?, type?, status? }` | **OK** |
| **POST** `/api/calendar` | `client/src/store/calendarStore.js:24` | `event.routes.js:14`<br>`createEventSchema` | `{ title, description?, startTime, endTime, type, attendees? }` | **OK** |
| **PUT** `/api/calendar/:id/status` | `client/src/store/calendarStore.js:35` | `event.routes.js:15`<br>`updateEventStatusSchema` | Params: `:id`<br>Body: `{ status }` | **OK** |
| **DELETE** `/api/calendar/:id` | `client/src/store/calendarStore.js:48` | `event.routes.js:16`<br>`eventIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/notifications` | `client/src/components/layout/Navbar.jsx:26` | `notification.routes.js:11`<br>`protect` | Headers: `Authorization` | **OK** |
| **PATCH** `/api/notifications/:id/read` | `client/src/components/layout/Navbar.jsx:34` | `notification.routes.js:12`<br>`notificationIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **PATCH** `/api/notifications/read-all` | `client/src/components/layout/Navbar.jsx:43` | `notification.routes.js:13`<br>`protect` | Headers: `Authorization` | **OK** |
| **GET** `/api/audit` | `client/src/pages/AuditLogs.jsx:22` | `audit.routes.js:12`<br>`getAuditLogsSchema` | Query: `{ action?, entityType?, page?, limit? }` | **OK** |
| **GET** `/api/communication/channels` | `client/src/store/communicationStore.js:23` | `channel.routes.js:13`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/channels` | `client/src/store/communicationStore.js:121` | `channel.routes.js:14`<br>`createChannelSchema` | `{ name, description?, type }` | **OK** |
| **POST** `/api/communication/channels/:id/join` | *Client joins via Socket `join_channel`* | `channel.routes.js:15`<br>`channelIdParamSchema` | Params: `:id` (ObjectId) | **OK** |
| **GET** `/api/communication/channels/:channelId/messages` | `client/src/store/communicationStore.js:36` | `channel.routes.js:16`<br>`channelIdParamSchema` | Params: `:channelId` (ObjectId) | **OK** |
| **POST** `/api/communication/channels/:channelId/messages` | `client/src/store/communicationStore.js:92` | `channel.routes.js:17`<br>`sendMessageSchema` | Params: `:channelId`<br>Body: `{ content }` | **OK** |
| **GET** `/api/communication/dm` | `client/src/store/communicationStore.js:63` | `dm.routes.js:13`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/dm/user/:userId` | `client/src/store/communicationStore.js:132` | `dm.routes.js:14`<br>`tenantGuard` | Params: `:userId` (ObjectId)<br>Body: `{}` | **OK** |
| **GET** `/api/communication/dm/:conversationId/messages` | `client/src/store/communicationStore.js:76` | `dm.routes.js:15`<br>`conversationIdParamSchema` | Params: `:conversationId` (ObjectId) | **OK** |
| **POST** `/api/communication/dm/:conversationId/messages` | `client/src/store/communicationStore.js:92` | `dm.routes.js:16`<br>`sendMessageSchema` | Params: `:conversationId`<br>Body: `{ content }` | **OK** |
| **GET** `/api/communication/announcements` | `client/src/store/communicationStore.js:101` | `announcement.routes.js:13`<br>`tenantGuard` | Headers: `x-org-id` | **OK** |
| **POST** `/api/communication/announcements` | `client/src/store/communicationStore.js:110` | `announcement.routes.js:14`<br>`createAnnouncementSchema` | `{ title, content, priority }` | **OK** |
| **GET** `/api/roles` | `client/src/pages/Roles.jsx:30` | `role.routes.js:14`<br>`restrictTo('ADMIN')` | Headers: `x-org-id` | **OK** |
| **POST** `/api/roles` | `client/src/pages/Roles.jsx:41` | `role.routes.js:13`<br>`createRoleSchema` | `{ name, description?, permissions }` | **OK** |
| **PATCH** `/api/roles/:id` | *N/A (Backend only / No client UI)* | `role.routes.js:15`<br>`updateRoleSchema` | Params: `:id`<br>Body: `{ name?, description?, permissions? }` | **OK** |
| **DELETE** `/api/roles/:id` | `client/src/pages/Roles.jsx:61` | `role.routes.js:16`<br>`deleteRoleSchema` | Params: `:id` (ObjectId) | **OK** |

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
