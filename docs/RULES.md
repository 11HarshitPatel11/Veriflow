# Veriflow Engineering Constitution & Architectural Rules (`RULES.md`)

This document serves as the authoritative engineering standard for the Veriflow platform. All new code, refactors, and feature additions (including TaskFlow) must comply with these non-negotiable rules.

---

## 1. Multi-Tenancy & Data Isolation

Veriflow is a strictly isolated multi-tenant system. Data leakage across organizations is considered a critical security vulnerability (P0).

- **Tenant Identification**: Every organization-scoped request must resolve tenant context via `protect` and `tenantGuard` middlewares.
- **Header & Token Matching**: The incoming `x-org-id` header must match one of the verified organization memberships in `req.user.organizations`.
- **Query Scoping**: Every database query on tenant-scoped collections (workflows, tasks, messages, channels, calendar events, audit logs, announcements, notifications) **MUST** explicitly filter by `{ orgId: req.orgId }`.
- **Route Parameters**: If a route specifies `:orgId` in the path, it must be validated against `req.orgId`. Mismatches must immediately reject with `403 Forbidden` (`FORBIDDEN_ORG_ACCESS`).
- **Socket Isolation**: Real-time Socket.io connections must only join rooms corresponding to verified user memberships (`org_<realOrgId>`). Never join arbitrary or unverified rooms.
- **Tenant Context in TypeScript**: Use the typed `TenantRequest` interface (`server/src/types/tenantRequest.ts`) for all new TypeScript handlers to guarantee `req.orgId` and `req.userRole` are present.

---

## 2. Layering & Separation of Concerns

Code must strictly respect architectural boundaries:

```
[ HTTP Request ]
       │
       ▼
[ Routes ]            -> Route definition, HTTP verbs, middleware attachment
       │
       ▼
[ Validation (Zod) ]  -> Input schema validation (body, query, params)
       │
       ▼
[ Middlewares ]       -> Authentication (protect), Tenancy (tenantGuard), RBAC (restrictTo)
       │
       ▼
[ Controllers ]       -> Context extraction (req.user, req.orgId), response formatting
       │
       ▼
[ Services / Queues ] -> Business logic, atomic transactions, background job dispatch
       │
       ▼
[ Models / DB ]       -> Mongoose schemas, compound indexes ({ orgId: 1, ... }), hooks
```

- **Routes**: No business logic in route definitions.
- **Controllers**: Thin controllers. Extract validated input and tenant context, call service or model methods, and return responses.
- **Services / Business Logic**: Pure business rules, state transitions, and coordination between models and queues.
- **Models**: Responsible for data persistence, schema invariants, and compound indexing (always prefixing queries with `orgId`).

---

## 3. Strict Input Validation (Zod)

- **Mandatory Schemas**: Every endpoint accepting `body`, `query`, or `params` must validate input using a Zod schema via `validate(schema)`.
- **Strict Keys**: Object schemas must enforce `.strict()` to reject unexpected or malicious properties.
- **No Sloppy Schemas**: Avoid `z.any()` or arbitrary objects. All enum fields, statuses, priorities, and roles must be derived from domain models or shared constants.
- **Canonical Formats**: No dual-format acceptance. Define canonical casing and naming (e.g., camelCase for timestamp fields, uppercase for status enums).
- **Fast Rejection**: Schema mismatches must fail fast with `400 Bad Request` and structured validation errors.

---

## 4. Atomic Transitions & Concurrency

- **No Read-Check-Save Anti-Patterns**: Never fetch a document, check its status in memory, mutate it, and call `save()`. This introduces race conditions under concurrent requests.
- **Atomic Operations**: State transitions must use atomic MongoDB operations:
  ```javascript
  const updated = await Model.findOneAndUpdate(
    { _id: id, orgId: req.orgId, status: 'PENDING' },
    { $set: { status: 'APPROVED', updatedBy: req.user._id, updatedAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('Resource not found or already transitioned', 409, 'STATE_CONFLICT');
  }
  ```
- **Optimistic Concurrency**: Where multi-step business transactions occur, leverage document versioning (`__v`) or condition preconditions.

---

## 5. Immutable Audit Logging

- **Mandatory Audit Records**: All state-modifying, financial, approval, administrative, or access-control operations must write an audit log entry.
- **Immutability**: Audit logs are append-only. The Audit model must enforce middleware guards preventing `updateOne`, `updateMany`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.
- **Audit Schema**: Every audit record must capture:
  - `orgId`: Organization context (mandatory).
  - `actorId`: User ID initiating the action.
  - `action`: Specific action identifier (e.g., `WORKFLOW_TRANSITION`, `ROLE_UPDATED`).
  - `targetType` & `targetId`: Resource affected.
  - `oldStatus` & `newStatus`: Explicit state transitions where applicable.
  - `metadata`: Sanitized context (never secrets or tokens).
  - `ipAddress` & `userAgent`: Network context.
  - `timestamp`: Creation date.

---

## 6. Standardized Error Shape

- **Centralized Handling**: All operational errors must instantiate `AppError` and be passed to `next(err)`. Never send raw unhandled errors or monkey-patch Express responses.
- **Unified Format**: All error responses across the platform must conform to:
  ```json
  {
    "success": false,
    "message": "Human-readable error description",
    "error": {
      "code": "STANDARDIZED_ERROR_CODE",
      "message": "Human-readable error description",
      "details": null,
      "requestId": "c1f7b09e-711e-451f-bf44-8d59187900b4"
    }
  }
  ```
- **Legacy Compatibility**: Include top-level `message` (and top-level `errors` on validation failures) to preserve client backward compatibility.

---

## 7. Security Hygiene & Secret Redaction

- **Zero Secrets in Logs**: Sensitive fields must be recursively redacted before any logging occurs. Fields to redact include:
  - `password`, `confirmPassword`, `newPassword`
  - `token`, `actionToken`, `refreshToken`, `jwt`
  - `secret`, `jwtSecret`, `apiKey`, `resendApiKey`
  - `authorization`, `cookie`
  - Connection strings containing embedded credentials
- **No Request Body Logging on Auth**: Never log raw request bodies on `/auth/login`, `/auth/register`, `/auth/reset-password`, or invite acceptance routes.
- **Queue Job Sanitization**: In BullMQ jobs, strip tokens and passwords from stored job data. Redact failed job payloads before persisting to the 24-hour failed queue.
- **Fail-Closed Security**: In production (`NODE_ENV=production`), if critical security infrastructure (e.g., Redis for distributed auth rate-limiting) is unavailable, the system must fail closed (HTTP 503) rather than falling back to an uncoordinated in-memory bypass.

---

## 8. Data Access & Cursor-Based Pagination

- **No Unbounded Queries**: Endpoints returning collections (messages, audit logs, workflow history, notifications) must enforce a maximum page size (e.g., `limit <= 100`).
- **Cursor Pagination**: For large, continuous datasets (chat messages, audit logs), use cursor-based pagination (e.g. `before=<timestamp>`, `since=<id>`) to avoid quadratic `skip()` performance penalties and data drift.
- **Compound Indexing**: Ensure all collections queryable by tenant have supporting indexes starting with `orgId`:
  - `{ orgId: 1, createdAt: -1 }`
  - `{ orgId: 1, status: 1 }`
  - `{ orgId: 1, channelId: 1, createdAt: -1 }`

---

## 9. Automated Testing Standards

- **Test Co-location & Execution**: Automated tests run via Jest in-band (`npm --prefix server test`).
- **Test Requirement**: Every new route, schema change, state transition, and bug fix must include comprehensive tests:
  - **Happy Path**: Successful request execution.
  - **Multi-Tenant Boundary**: Tenant A cannot access, mutate, or observe Tenant B's data (assert HTTP 404 or 403).
  - **Negative Inputs**: Zod schema rejection tests (assert HTTP 400 with invalid payloads).
  - **Auth & RBAC**: Unauthenticated (HTTP 401) and unauthorized role (HTTP 403) assertions.
  - **Idempotency**: Retrying the same operation or background job does not cause duplicate effects.
- **Deterministic Runs**: Tests must not rely on external live network services; mock Redis and email providers as required in test environments.
