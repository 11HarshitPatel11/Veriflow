# Contributing to Veriflow

Thank you for contributing to Veriflow. Please follow these conventions so the repository stays reproducible, secure, and demo-ready.

---

## 1. Branch Naming

Branch from `main` using short, descriptive prefixes:

- `feat/<topic>` — new features
- `fix/<topic>` — bug fixes
- `build/<topic>` — Docker, Vite, TypeScript, or build tooling changes
- `ci/<topic>` — GitHub Actions or automation changes
- `docs/<topic>` — documentation updates
- `chore/<topic>` — maintenance, dependencies, or git hooks

---

## 2. Commit Convention & Git Hooks

All commits must follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional-scope>): <imperative summary>
```

Examples:
- `feat(tasks): add approval gate badge to task card`
- `fix(auth): prevent double verify-email POST under StrictMode`
- `build(docker): add multi-stage server Dockerfile`

This repository enforces hooks at the root via **Husky**:
1. `npm install` at the repository root installs Husky hooks.
2. `pre-commit` runs `lint-staged` (`eslint --fix` on staged `client/**/*.{js,jsx,ts,tsx}` files).
3. `commit-msg` runs `commitlint` against `@commitlint/config-conventional`.

---

## 3. Running Tests Locally

### Server (Jest + TypeScript)
```bash
npm --prefix server test
npm --prefix server run typecheck
```

### Client (Vitest + ESLint)
```bash
npm --prefix client test -- --run
npm --prefix client run lint
npm --prefix client run build
```

---

## 4. Running Locally & Testing in Docker

1. Copy the root environment template:
   ```bash
   cp .env.example .env
   ```
2. Start the full stack (replica-set MongoDB, Redis, Mailpit, API, BullMQ worker, and Nginx web):
   ```bash
   docker compose up -d --build
   ```
3. Verify service health and seed demo data:
   ```bash
   docker compose ps
   curl -f http://localhost:5000/health
   curl -f http://localhost:5000/ready
   docker compose exec api node scripts/seed.js --reset
   ```
4. Tear down everything including volumes:
   ```bash
   docker compose down -v
   ```

---

## 5. CI Gates (`.github/workflows/ci.yml`)

Every `push` and `pull_request` triggers five parallel jobs (`Node 20`, `fail-fast: false`):

| Job | What it checks |
| :--- | :--- |
| **Lint** | `npm --prefix client run lint` + `node --check` on `server/src/**/*.js` |
| **Typecheck** | `npm --prefix server run typecheck` (`tsc --noEmit`) |
| **Test** | Server Jest suite with coverage summary (backed by `mongo:7` & `redis:7-alpine` services) + Client Vitest suite |
| **Build** | `npm --prefix server run build` (`tsc`) + `npm --prefix client run build` (`vite build`) |
| **Audit** | `npm audit --omit=dev --audit-level=high` on `/server` and `--audit-level=critical` on `/client` (see `docs/SECURITY_STATUS.md` for transitive `ws` advisory) |

---

## 6. Adding Dependencies Safely

1. Install inside the target package only (`npm --prefix server install <pkg>` or `npm --prefix client install <pkg>`).
2. Run a production security audit immediately:
   ```bash
   npm --prefix server audit --omit=dev --audit-level=high
   npm --prefix client audit --omit=dev --audit-level=high
   ```
3. Commit the updated `package-lock.json` alongside `package.json`.
4. **Major version holds:** Dependabot (`.github/dependabot.yml`) groups minor/patch updates weekly and ignores major bumps for `express`, `mongoose`, `react`, `react-dom`, and `vite`. Do not merge major upgrades for these packages without explicit maintainer approval and full regression testing.
