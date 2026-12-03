# Veriflow Design System & UI Reference

This directory contains design specifications, tokens, and visual assets for **Veriflow ("Veri" + "flow")**.

---

## Directory Contents

- **`TOKENS.md`**: Formal specification of all design tokens, including CSS custom properties, color palette (Dark & Light themes), typography scale, 8px spatial grid, radii, control heights, motion curves, and WCAG AA contrast calculations.
- **`screens/`**: Visual evidence and regression screenshots for both Dark and Light themes across viewport breakpoints (1440px desktop, 1024px tablet, 860px tablet, 390px mobile).
- **`overview-dark.png`** *(optional asset)*: Reference mock for the dark theme Overview dashboard.
- **`overview-light.png`** *(optional asset)*: Reference mock for the light theme Overview dashboard.
- **`veriflow-overview-reference.html`** *(optional asset)*: Visual prototype containing SVGs, layout structure, and animation curves.

---

## Viewing the Design System in Development

A dedicated component playground and design system catalog is available in development mode:

1. Start the client development server:
   ```bash
   npm --prefix client run dev
   ```
2. Navigate to:
   ```text
   http://localhost:5173/dev/design
   ```
3. The `/dev/design` route provides:
   - Live Dark / Light theme switching
   - Full component catalog in every interactive state (default, hover, focus-visible, active press, disabled, loading, error)
   - Color swatches with computed contrast ratios against their respective surfaces
   - Typography scale rendering with tabular numeral comparison
   - Motion tokens with test animations
   - Simulated dashboard layout built with Veriflow design tokens
