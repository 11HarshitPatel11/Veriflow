# Authentication & Multi-Tenancy Architecture (Veriflow)

## 1. Overview & Security Model

Veriflow implements an enterprise-grade authentication, session management, and multi-tenancy architecture designed to eliminate credential theft, session hijacking, replay attacks, and cross-tenant data leakage.

```
+-----------------------------------------------------------------------------------------+
|                                    CLIENT APPLICATION                                   |
|  - Access Token: IN-MEMORY ONLY (Zustand store, never written to localStorage or cookie)|
|  - Refresh Token: Stored exclusively as an httpOnly, SameSite=Lax, Secure cookie       |
|  - Active Workspace (orgId): In memory & localStorage (UI preference only)              |
|  - Single-flight refresh interceptor queues concurrent requests on 401                   |
+-----------------------------------------------------------------------------------------+
                                      |          ^
         Bearer JWT (15-min)          |          |  httpOnly Cookie (30-day, scoped /api/auth)
         X-Requested-With: XMLHttpRequest        |  X-Org-Id: <activeOrgId>
                                      v          |
+-----------------------------------------------------------------------------------------+
|                                      API SERVER                                         |
|  - protect middleware: verifies JWT signature & checks session revocation cache (60s)    |
|  - CSRF Shield: validates Origin & X-Requested-With on sensitive cookie endpoints        |
|  - Rate Limiter: Redis-backed with fail-closed production semantics                      |
|  - Account Lockout: 5 failed logins within 15 mins triggers 15-min lockout               |
|  - Timing Equalization: constant-time dummy comparisons mitigate user enumeration       |
+-----------------------------------------------------------------------------------------+
                                      |          ^
                                      v          |
+-----------------------------------------------------------------------------------------+
|                                    DATABASE (MongoDB)                                   |
|  - users: credentials, emailVerifiedAt, organizations: [{ orgId, role }]                |
|  - sessions: userId, tokenHash (SHA-256), familyId, userAgent, ip, expiresAt, revokedAt   |
|  - organizations: name, nameLower, slug (unique, indexed)                               |
|  - audit_logs: immutable record of AUTH & SESSION security events                       |
+-----------------------------------------------------------------------------------------+
```

---

## 2. Token Lifecycle & Rotation

### 2.1 Access Tokens
- **Lifespan**: 15 minutes.
- **Payload**: `{ id: string, sid: string }` where `id` is the user ID and `sid` is the session ID.
- **Storage**: In-memory only in Zustand. Cleared on tab close or manual logout.
- **Transmission**: `Authorization: Bearer <token>` HTTP header.

### 2.2 Refresh Tokens & Session Collection
- **Lifespan**: 30 days.
- **Format**: Cryptographically secure 256-bit random hex string.
- **Storage**: Only the SHA-256 hash (`crypto.createHash('sha256').update(rawToken).digest('hex')`) is stored at rest in the `Session` collection:
  ```javascript
  {
    userId: ObjectId,
    tokenHash: String,       // SHA-256
    familyId: String,        // UUID identifying the token lineage
    userAgent: String,
    ip: String,
    createdAt: Date,
    lastUsedAt: Date,
    expiresAt: Date,         // 30 days
    revokedAt: Date,         // null if active
    replacedBy: ObjectId     // points to the next rotated session
  }
  ```
- **Cookie Attributes**:
  - `httpOnly: true` (prevents XSS access)
  - `SameSite: 'Lax'` (mitigates CSRF)
  - `Secure: process.env.NODE_ENV === 'production'`
  - `Path: '/api/auth'` (scoped strictly to auth endpoints)
  - `Max-Age: 30 * 24 * 60 * 60`

### 2.3 Rotation on Every Refresh
When `POST /api/auth/refresh` is called:
1. The raw refresh token is read from the cookie and hashed.
2. The active session is located in the database.
3. If the session exists and has **already been revoked or replaced** (`revokedAt !== null`), **TOKEN REUSE IS DETECTED**:
   - The entire token family (`familyId`) is immediately revoked in MongoDB.
   - An audit log event `REFRESH_REUSE_DETECTED` is recorded.
   - The refresh cookie is cleared.
   - A `401 Unauthorized` with error code `REFRESH_TOKEN_REUSE_DETECTED` is returned.
4. If valid:
   - The old session is marked as revoked (`revokedAt = now`) and linked to `replacedBy`.
   - A new random refresh token is generated.
   - A new session document is created sharing the same `familyId`.
   - A fresh 15-minute access token `{ id, sid: newSession._id }` is returned.
   - The fresh refresh token cookie is set on the response.

### 2.4 In-Memory Session Revocation Cache
To avoid database lookups on every single authenticated request, `protect` middleware uses a 60-second in-memory cache:
- Active sessions are cached for up to 60 seconds.
- Session revocation, logout, or password changes explicitly invalidate the cache entry (`invalidateSessionCache(sid)`).

---

## 3. CSRF Protection
Cookie-based endpoints (`/auth/refresh`, `/auth/logout`, `/auth/logout-all`) enforce a defense-in-depth CSRF shield:
1. **SameSite=Lax Cookie**: Browsers do not attach cookies to cross-origin background POST requests.
2. **Custom Header Check**: Requires the custom header `X-Requested-With: XMLHttpRequest`. Cross-origin forms and simple cross-origin requests cannot set custom headers without triggering a preflight CORS check.
3. **Origin & Referer Validation**: Validates the request `Origin` or `Referer` against the configured CORS allowlist (`CORS_ORIGIN`).

---

## 4. Email Verification & Onboarding

### 4.1 Verification Lifecycle
1. **Registration**:
   - User provides `name`, `email`, `password`.
   - Account is created with `emailVerifiedAt: null` and `organizations: []`.
   - A 32-byte cryptographically random token is generated; its SHA-256 hash is stored on the user (`select: false`), valid for 24 hours.
   - A verification email with link `http://frontend/verify-email?token=<raw>` is dispatched.
2. **Verification**:
   - User visits `http://frontend/verify-email?token=<raw>`.
   - Client immediately strips `?token=...` from the browser address bar via `history.replaceState` to prevent token leakage via referrer or history.
   - Calls `POST /api/auth/verify-email` with `{ token }`.
   - Server updates `emailVerifiedAt = new Date()`, unsets the verification token, logs `EMAIL_VERIFIED`, and returns success.
3. **Resend Verification**:
   - `POST /api/auth/resend-verification` accepts `{ email }`.
   - Always returns generic 200 response to prevent email enumeration.

### 4.2 Workspace Multi-Tenancy & Onboarding
- **Strict Tenant Separation**: Users register as individual humans with 0 organizations.
- **Onboarding Guard**: Unverified users receive `403 EMAIL_NOT_VERIFIED` if attempting to create organizations, send invites, or accept invites.
- **Organization Creation (`POST /api/organizations`)**:
  - Requires verified email.
  - Generates unique lowercase slug (e.g. `acme-corp`).
  - Assigns creator role `ADMIN`.
- **Leaving an Organization (`POST /api/organizations/:orgId/leave`)**:
  - If user is the last remaining `ADMIN`, the leave request is rejected with `400 CANNOT_LEAVE_AS_LAST_ADMIN`.
- **Hashed Invite Tokens**:
  - Invitation tokens are hashed with SHA-256 at rest in the database.
  - Acceptance (`POST /api/invites/accept`) validates raw token hash against the database.

---

## 5. Password Policy & Security Protections

### 5.1 Password Policy
Enforced synchronously by Zod validator:
- Minimum length: 10 characters.
- Maximum length: 128 characters.
- Rejection of commonly compromised passwords (e.g. `password123`, `1234567890`, etc.).
- Rejection of passwords similar or identical to the user's email address.

### 5.2 Account Lockout
- **Threshold**: 5 failed login attempts for a specific email within 15 minutes.
- **Lockout Duration**: 15 minutes.
- **Storage**: Redis counter with automatic in-memory fallback.
- **Timing Equalization**: When an account is locked or an unknown email is supplied, `bcrypt.compare(password, DUMMY_HASH)` is executed to equalize response latency and prevent user enumeration timing attacks.
- **Auto-Unlock**: Password reset automatically clears lockout state.

### 5.3 Password Reset & Session Revocation
- `POST /api/auth/forgot-password`: Generates 30-minute SHA-256 hashed reset token; always returns a generic 200 message.
- `POST /api/auth/reset-password/:token`:
  - Validates expiry and hash.
  - Sets new password.
  - **REVOKES ALL SESSIONS** for the user in the database.
  - Clears account lockout.
  - Logs `PASSWORD_RESET` audit event.
- `POST /api/auth/change-password`:
  - Requires authenticated session and valid `currentPassword`.
  - Sets new password.
  - **REVOKES ALL OTHER SESSIONS** (keeps current session active).
  - Logs `PASSWORD_CHANGED` audit event.
  - Dispatches security alert email to the user.

---

## 6. End-to-End Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Client as Web App (Zustand)
    participant Server as API Gateway
    participant SessionDB as Sessions & Users DB
    participant Mail as BullMQ / Email Driver

    Note over User,Client: 1. Registration & Verification Flow
    User->>Client: Enters Name, Email, Password
    Client->>Server: POST /api/auth/register
    Server->>SessionDB: Create User (emailVerifiedAt: null, organizations: [])
    Server->>Mail: Queue Verification Email (token=<rawToken>)
    Server->>SessionDB: Create Session #1 (familyId: F1)
    Server-->>Client: 201 Created (Token in memory, Set-Cookie: veriflow_refresh_token)
    Client->>Client: Redirect to /check-your-email

    User->>Client: Clicks verification link in email
    Client->>Client: Strip token from URL bar
    Client->>Server: POST /api/auth/verify-email { token }
    Server->>SessionDB: Hash token, set emailVerifiedAt = now
    Server-->>Client: 200 OK
    Client->>Client: Redirect to /onboarding

    Note over User,Client: 2. Workspace Onboarding Flow
    User->>Client: "Create Workspace" (name: Acme, slug: acme-corp)
    Client->>Server: POST /api/organizations { name, slug }
    Server->>SessionDB: Create Organization & add user as ADMIN
    Server-->>Client: 201 Created
    Client->>Client: Set active org, Navigate to / (Dashboard)

    Note over User,Client: 3. Session Refresh & Rotation Flow
    Client->>Server: API Request (15m Access Token Expired -> 401)
    Client->>Server: POST /api/auth/refresh (Cookie: veriflow_refresh_token #1, X-Requested-With)
    Server->>SessionDB: Hash token, find Session #1
    alt Token Reused (Already Revoked)
        Server->>SessionDB: Revoke all sessions with familyId: F1
        Server-->>Client: 401 Unauthorized (REFRESH_TOKEN_REUSE_DETECTED)
        Client->>Client: Clean logout & redirect to /login
    else Valid Token
        Server->>SessionDB: Revoke Session #1, Create Session #2 (familyId: F1)
        Server-->>Client: 200 OK { token: AccessToken2 }, Set-Cookie: veriflow_refresh_token #2
        Client->>Server: Retry original queued requests with AccessToken2
    end

    Note over User,Client: 4. Security Tab & Session Revocation
    User->>Client: Views Settings -> Security
    Client->>Server: GET /api/auth/sessions
    Server->>SessionDB: Query active sessions for user
    Server-->>Client: 200 OK [Session 1, Session 2]
    User->>Client: Clicks "Revoke" on unrecognized device
    Client->>Server: DELETE /api/auth/sessions/:id
    Server->>SessionDB: Set revokedAt = now
    Server-->>Client: 200 OK
```
