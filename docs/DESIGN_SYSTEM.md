# Veriflow Design System (`DESIGN_SYSTEM.md`)

Veriflow ("Veri" + "flow" — *Verified work, in motion*) uses a token-driven visual language engineered around a persistent Navy frame (`#121826`), crisp geometric surfaces, and restrained semantic accents.

Full raw CSS token tables and contrast ratios are maintained in [docs/design/TOKENS.md](design/TOKENS.md) and implemented in `client/src/styles/tokens.css` + `client/tailwind.config.js`.

---

## 1. Color System & Dual-Theme Architecture

The application shell (Sidebar, Topbar, MobileNav, and Auth brand panel) remains Navy (`#121826`) in **both** themes. Theme switching (`data-theme="light"` on `<html>`, persisted under `veriflow_theme`) transforms the main content sheet, cards, borders, and typography:

| Role | Dark Theme (Default) | Light Theme | Usage |
| --- | --- | --- | --- |
| Frame (`--color-frame`) | `#121826` | `#121826` | Persistent outer navigation shell & auth brand rail |
| Sheet (`--color-sheet`) | `#161E31` | `#FFFFFF` | Main rounded content canvas |
| Card (`--color-card`) | `#1C2640` | `#FFFFFF` | Elevated cards, modals, table containers, form inputs |
| Line (`--color-line`) | `#2B3858` | `#E3E9F4` | 1px hairlines, table dividers, card & input borders |
| Ink (`--color-ink`) | `#F2F5FB` | `#121826` | Primary headings, body copy, labels |
| Muted (`--color-muted`) | `#9AA7C0` | `#5B667D` | Metadata, helper copy, table headers |
| Hover (`--color-hover`) | `#223052` | `#F5F8FF` | Row/button hover surfaces |
| Brand Blue (`--color-brand`) | `#2A66FF` | `#2A66FF` | Primary CTAs, active nav pill, hero surface (`4.73:1` with `#FFFFFF`) |
| Brand Dark (`--color-brand-dark`) | `#1F4FD6` | `#1F4FD6` | Primary hover & pressed state |
| Coral (`--color-coral`) | `#FF7A6B` | `#FF7A6B` | Blocked / rejected / incident / destructive accents |
| Pill Approval (`bg` / `text`) | `rgba(42,102,255,0.16)` / `#A9C2FF` | `#EAF0FF` / `#1F4FD6` | Approved, submitted, or active status pills |
| Pill Blocked (`bg` / `text`) | `rgba(255,122,107,0.16)` / `#FF9F93` | `#FFF0ED` / `#B3321F` | Rejected, blocked, incident, and danger states |

---

## 2. Typography, Spacing, Radii & Motion

- **Font stack:** `Plus Jakarta Sans`, `Inter`, system sans-serif (`font-sans`), with `JetBrains Mono` / monospace for IDs and tokens.
- **Scale:**
  - Page title (`text-title`): `44px` (`32px` mobile), bold, `-0.035em` tracking.
  - Hero numeral: `54px` (`42px` mobile), bold, `-0.04em` tracking.
  - Section/card header (`text-hero`): `17px`, bold.
  - Body (`text-body`): `14px`.
  - Meta / Eyebrow (`text-meta`): `12px`, uppercase tracking `0.12em` for section eyebrows.
- **Radii:** Sheet `22px`, Hero `18px`, Card `16px`, Control `10px`, Row/Input `12px`, Pill `999px`.
- **Control Heights:** `sm` = `36px`, `md` = `40px`, `lg` = `44px` (minimum touch target on mobile).
- **Motion:** `180ms cubic-bezier(0.22, 1, 0.36, 1)` (`ease-veriflow`), honoring `prefers-reduced-motion: reduce`.

---

## 3. Core Component Catalog (`client/src/components/ui/`)

| Component | Purpose & Rules |
| --- | --- |
| `Button` | Variants: `primary`, `secondary`, `ghost`, `hero-inverse`, `danger` (uses `pill-coral-bg`/`pill-coral-text` for >= 4.5:1 AA contrast). |
| `Input` / `Select` | Tokenized borders (`border-line`), `focus:ring-2 focus:ring-brand`, built-in `label`, `error` (`role="alert"`), and `helperText` `aria-describedby` wiring. |
| `Card` / `PanelHeader` | Standard container (`bg-card border border-line rounded-card p-5`) with uppercase panel title and right-aligned metadata. |
| `Pill` | Semantic status indicator (`approval`, `blocked`, `neutral`) with optional 12px leading icon. |
| `SegmentedControl` | Tab/filter pill group (`Today / This week / All`, `Month / Week / Day / Agenda`, Settings tabs). |
| `Avatar` | Displays user photo if present; otherwise renders 1 of 4 illustrated Veriflow SVG avatars deterministically from `userId` (hash via `getDeterministicAvatarVariant`). |
| `Modal` | Accessible dialog with focus trap, `Esc`-to-close, backdrop click, and trigger focus restoration. Required for all destructive actions. |
| `Skeleton` / `EmptyState` / `ErrorState` | Mandatory triad on every async list/detail view. `EmptyState` supports theme-aware inline SVG variants (`approvals`, `messages`, `events`, `results`, `403`, `404`). |
| `CommandPalette` | Lazy-loaded `Ctrl/Cmd+K` modal with registry pattern (`commandRegistry.js`), `aria-activedescendant`, and `g then d/a/c/k` navigation chords. |
| `AuthSplitLayout` | Desktop split-screen auth shell (Navy brand rail + `AuthSplitIllustration` on left, themed form card on right); stacks cleanly at `390px`. |

---

## 4. Iconography Rules (Lucide React)

- Standard stroke width: `1.75` (`strokeWidth={1.75}`).
- Sizes: `14px`–`16px` inside buttons/pills/meta rows; `18px`–`20px` in sidebar/topbar navigation.
- Always mark purely decorative icons with `aria-hidden="true"` and provide `aria-label` on icon-only buttons.

---

## 5. Do / Don't Engineering Rules

1. **DO** use semantic design tokens (`bg-sheet`, `bg-card`, `border-line`, `text-ink`, `text-muted`, `bg-brand`, `bg-pill-coral-bg`, `text-pill-coral-text`).
2. **DON'T** introduce hardcoded Tailwind color palettes (`slate-*`, `indigo-*`, `violet-*`, `purple-*`, `teal-*`, `emerald-*`, `amber-*`, `gray-*`, `red-*`, `green-*`, `yellow-*`) or `text-white` inside themed light/dark cards.
3. **DON'T** display placeholder/demo widgets (Blocker Radar, Workload, Decision Log) on the production Overview (`/`). Those remain scoped to `/dev/design/overview` until TaskFlow backend models ship.
4. **DO** wrap every destructive action (role deletion, invite revocation, session revocation, comment/event deletion) in a confirm `Modal`. Never use `window.confirm()` or `window.alert()`.
5. **DO** provide inline validation errors, `aria-live="polite"` server error banners, and automatic focus on the first invalid field or server alert.
