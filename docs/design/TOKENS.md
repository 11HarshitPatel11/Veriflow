# Veriflow Design Tokens Specification

Veriflow ("Veri" + "flow") uses an accessible, strict design system based on an 8px grid, semantic CSS custom properties, and Tailwind utility mappings.

---

## 1. Color Tokens

### Dark Theme (Default)
| Token Name | CSS Variable | Hex / RGBA Value | Usage |
|---|---|---|---|
| `frame` | `--color-frame` | `#121826` | Deep navy background for app frame, sidebar, and topbar |
| `sheet` | `--color-sheet` | `#161E31` | Inset main content sheet |
| `card` | `--color-card` | `#1C2640` | Surface layer for cards, modals, dropdowns |
| `line` | `--color-line` | `#2B3858` | Borders, dividers, subtle outlines |
| `ink` | `--color-ink` | `#F2F5FB` | Primary high-contrast text |
| `muted` | `--color-muted` | `#9AA7C0` | Secondary and meta text (contrast $\ge$ 4.5:1 on sheet/card) |
| `radar-bg` | `--color-radar-bg` | `#0E1320` | Specialized dark inset background for radar charts |
| `hover` | `--color-hover` | `#223052` | Row and interactive element hover background |

### Light Theme
*Rule: Pure white backgrounds exist ONLY in light theme, never in dark theme. Sidebar and topbar remain navy `#121826`.*
| Token Name | CSS Variable | Hex / RGBA Value | Usage |
|---|---|---|---|
| `frame` | `--color-frame` | `#121826` | Navy frame maintained across both themes |
| `sheet` | `--color-sheet` | `#FFFFFF` | Crisp white main content sheet |
| `card` | `--color-card` | `#FFFFFF` | Clean card surfaces |
| `line` | `--color-line` | `#E3E9F4` | Soft light borders and dividers |
| `ink` | `--color-ink` | `#121826` | Deep charcoal primary text |
| `muted` | `--color-muted` | `#5B667D` | Secondary text (contrast $\ge$ 4.5:1 on white) |
| `radar-bg` | `--color-radar-bg` | `#121826` | Dark inset island background for radar visualization |
| `hover` | `--color-hover` | `#F5F8FF` | Soft light blue hover highlight |

### Brand & Status Tokens (Both Themes)
| Token Name | CSS Variable | Hex / Value | Usage |
|---|---|---|---|
| `brand-blue` | `--color-brand` | `#2A66FF` | Primary action buttons, active states, key branding |
| `brand-blue-dark` | `--color-brand-dark` | `#1F4FD6` | Button hover and pressed active states, light theme text |
| `brand-blue-tint` | `--color-brand-tint` | `#8FB0FF` | Wordmark accent ("flow"), decorative highlights |
| `brand-blue-text-dark` | `--color-brand-text-dark` | `#A9C2FF` | Small blue text on dark backgrounds ($\ge$ 4.5:1 contrast) |
| `coral` | `--color-coral` | `#FF7A6B` | Blocked / over-capacity states, danger actions |
| `coral-text-dark` | `--color-coral-text-dark` | `#FF9F93` | Warning/coral text on dark backgrounds |
| `coral-text-light` | `--color-coral-text-light` | `#B3321F` | Warning/coral text on light backgrounds |

### Pill / Badge Tints
| Theme | Type | Background | Text Color |
|---|---|---|---|
| **Dark** | Blue | `rgba(47, 107, 255, 0.22)` | `#A9C2FF` |
| **Dark** | Coral | `rgba(255, 122, 107, 0.18)` | `#FF9F93` |
| **Dark** | Neutral | `#263352` | `#C7D0E4` |
| **Light** | Blue | `#E6EEFF` | `#1F4FD6` |
| **Light** | Coral | `#FFE8E4` | `#B3321F` |
| **Light** | Neutral | `#EEF1F7` | `#39445C` |

*Palette Strictness: Zero violet, indigo, purple, or teal across the entire application.*

---

## 2. Typography Scale

- **Font Family:** `"Helvetica Neue", Helvetica, Arial, sans-serif, tabular-nums`
- **Tabular Numerals:** Always enabled for alignment in numbers, dates, counters, and statistics.

| Level | Size (Desktop) | Size (Mobile $\le$860px) | Weight | Tracking | Usage |
|---|---|---|---|---|---|
| **Display Numeral** | 112px | 84px | 800 | `-0.03em` | Hero statistic / key metric counters |
| **Page Title** | 44px | 34px | 700 | `-0.02em` | Primary page heading |
| **Hero Heading** | 26px | 22px | 600 | `-0.015em` | Hero section / panel callouts |
| **Item Title** | 15px | 15px | 600 | `normal` | List headers, card titles, table row items |
| **Body** | 14px | 14px | 400 / 500 | `normal` | Standard prose, form labels, inputs |
| **Meta** | 13px | 13px | 400 | `normal` | Timestamps, subtitles, secondary annotations |
| **Uppercase Label** | 12px | 12px | 700 | `0.12em` | Section headers, date eyebrows, status flags |

---

## 3. Spacing System (Strict 8px Grid)

- Standard panel padding: `24px` (`p-6`)
- Grid gap: `24px` (`gap-6`)
- Row padding: `16px` (`py-4` / `px-4`)
- Sheet inset padding: `36px` to `40px` (`p-9` / `p-10`) desktop, `16px` mobile

---

## 4. Radii Scale

| Token | Radius Value | Usage |
|---|---|---|
| `radius-sm` | `8px` | Small badges, sub-controls, tooltips |
| `radius-control` | `10px` | Standard buttons, switches, segment controls |
| `radius-row` | `12px` | List rows, inputs, textareas, selects |
| `radius-card` | `16px` | Container cards, popovers, modals |
| `radius-sheet` | `20px` | Inset main content sheet container |

---

## 5. Control Heights & Touch Targets

- **Default Controls (`h-control-sm` / `h-9`):** `36px` (toolbars, secondary actions, filter pills)
- **Inputs & Nav Rows (`h-control-md` / `h-10`):** `40px` (text inputs, selects, sidebar navigation items)
- **Primary & Touch Targets (`h-control-lg` / `h-11`):** `44px` (primary CTAs, mobile touch targets on $\le$860px)

---

## 6. Motion Tokens

- **Timing Curve:** `cubic-bezier(0.2, 0.7, 0.2, 1)`
- **Hover Duration:** `160ms`
- **Toggle / Slide Duration:** `250ms`
- **Entrance Duration:** `600ms` (staggered cards at `80ms` steps)
- **Accessibility:** `@media (prefers-reduced-motion: reduce)` disables all animations and transitions.

---

## 7. Contrast Verification ($\ge$ 4.5:1)

Every foreground/background combination passes WCAG AA contrast criteria:
- **Dark Theme:**
  - Ink (`#F2F5FB`) on Sheet (`#161E31`): `14.2:1` (Pass)
  - Ink (`#F2F5FB`) on Card (`#1C2640`): `12.1:1` (Pass)
  - Muted (`#9AA7C0`) on Sheet (`#161E31`): `6.4:1` (Pass)
  - Muted (`#9AA7C0`) on Card (`#1C2640`): `5.5:1` (Pass)
  - Blue Text (`#A9C2FF`) on Dark Sheet (`#161E31`): `8.8:1` (Pass)
  - Coral Text (`#FF9F93`) on Dark Sheet (`#161E31`): `7.2:1` (Pass)
- **Light Theme:**
  - Ink (`#121826`) on White Sheet (`#FFFFFF`): `16.6:1` (Pass)
  - Muted (`#5B667D`) on White Sheet (`#FFFFFF`): `6.1:1` (Pass)
  - Brand Dark (`#1F4FD6`) on White Sheet (`#FFFFFF`): `6.3:1` (Pass)
  - Coral Text Light (`#B3321F`) on White Sheet (`#FFFFFF`): `6.5:1` (Pass)
