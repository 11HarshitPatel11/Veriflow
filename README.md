# Veriflow – Enterprise Workflow & Internal Operations Platform

Veriflow is a workflow-first internal operations platform built to manage structured company processes like approvals, incident tracking, and multi-level decision making with role-based enforcement and immutable audit logging.

## 🚀 Key Features

- **Multi-Tenant SaaS Design**: Data isolation by `orgId`.
- **RBAC (Role-Based Access Control)**: Enforced at both frontend and backend (Middleware level).
- **Workflow State Engine**: Rigid state transition validation.
- **Multi-Level Approval System**: Sequential, role-specific approval hierarchy.
- **Incident Management**: Lifecycle tracking for internal issues.
- **Immutable Audit Logging**: Read-only tracking of all system actions.

## 🛠 Tech Stack

- **Frontend**: React, Tailwind CSS, TanStack Query, Zustand, Framer Motion, Lucide icons.
- **Backend**: Node.js, Express, MongoDB, Mongoose, JWT, Bcrypt.

---

## 🏗 System Architecture

The platform follows a modular monolith architecture. Each functionality (Auth, Workflow, Organization, Audit) is encapsulated within its own module in the backend.

### ER Diagram (Mermaid)

```mermaid
erDiagram
    Organization ||--o{ User : belongs_to
    Organization ||--o{ Workflow : owns
    Organization ||--o{ AuditLog : tracks
    User ||--o{ Workflow : creates
    Workflow ||--o{ ApprovalStep : contains
    Workflow ||--o{ History : embeds
    User ||--o{ AuditLog : performs
```

### Workflow State Diagram

#### Approval Workflow
```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED : Submit
    SUBMITTED --> APPROVED : All Levels Approve
    SUBMITTED --> REJECTED : Any Level Rejects
    APPROVED --> [*]
    REJECTED --> [*]
```

#### Incident Workflow
```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS : Assign/Start
    IN_PROGRESS --> RESOLVED : Resolve
    RESOLVED --> [*]
```

---

## 🔐 RBAC Matrix

| Role | Create Workflow | View Workflows (Org) | Approve Step (Assigned) | Resolve Incident | View Audit Logs |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **ADMIN** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **MANAGER** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **EMPLOYEE** | ✅ | ✅ (Own) | ❌ | ❌ | ❌ |
| **HR** | ✅ | ✅ | ✅ | ❌ | ✅ |
| **FINANCE** | ✅ | ✅ | ✅ | ❌ | ❌ |

---

## 📋 Multi-Level Approval Flow

1. **Creation**: User creates an `APPROVAL` workflow and defines levels (e.g., Level 1: MANAGER, Level 2: FINANCE).
2. **Submission**: Workflow moves from `DRAFT` to `SUBMITTED`.
3. **Sequential Processing**: 
   - Level 1 approver (MANAGER) sees the request. Others cannot approve yet.
   - If Level 1 approves, Level 2 (FINANCE) is notified.
   - If any level rejects, the entire workflow becomes `REJECTED`.
4. **Completion**: Once the final level approves, the workflow status becomes `APPROVED`.

---

## ⚙️ Setup Instructions

### Prerequisites
- Node.js (v16+)
- MongoDB (Running locally or Atlas)

### Backend Setup
1. Navigate to `/server`.
2. Install dependencies: `npm install`.
3. Create `.env` file (see below).
4. Start development server: `npm run dev` (uses nodemon).

### Frontend Setup
1. Navigate to `/client`.
2. Install dependencies: `npm install`.
3. Start development server: `npm run dev`.
4. Access at `http://localhost:5173`.

---

## 🔑 Environment Variables

### Backend (`/server/.env`)
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/orbit
JWT_SECRET=your_jwt_secret_key
NODE_ENV=development
```

### Frontend (`/client/.env` - optional if using defaults)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 🧠 Edge Cases Handled

- **Concurrency**: State transitions are validated against the current database state.
- **Role Enforcement**: Backend middleware verify user role for the specific `orgId`.
- **Sequential Approval**: Prevents Level N from approving before Level N-1.
- **Immutability**: Audit logs cannot be modified once created.
- **Data Isolation**: Cross-org access is blocked via middleware.
