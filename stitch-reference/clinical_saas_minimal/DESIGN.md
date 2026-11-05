---
name: Clinical SaaS Minimal
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#3f4850'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#707881'
  outline-variant: '#bfc7d2'
  surface-tint: '#006398'
  primary: '#006194'
  on-primary: '#ffffff'
  primary-container: '#007bb9'
  on-primary-container: '#fdfcff'
  inverse-primary: '#93ccff'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#006947'
  on-tertiary: '#ffffff'
  tertiary-container: '#00855b'
  on-tertiary-container: '#f5fff6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#cce5ff'
  primary-fixed-dim: '#93ccff'
  on-primary-fixed: '#001d31'
  on-primary-fixed-variant: '#004b73'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.02em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system delivers an ultra-clean, minimalist clinical SaaS interface. Drawing direct inspiration from the precision of Stripe and the clarity of Linear, the aesthetic bridges professional medical rigor with consumer-grade software delight. 

The interface evokes absolute trust, calm efficiency, and cognitive ease. By removing visual noise and prioritizing data density alongside whitespace, the UI ensures healthcare professionals can quickly parse critical patient and administrative metrics without fatigue.

- **Design Style:** Modern Minimalism with structured high-contrast typography and subtle surface differentiation.
- **Target Audience:** Clinicians, practice managers, and healthcare administrators.
- **Emotional Response:** Reassured, focused, efficient, and in control.

## Colors

The color system is engineered for maximum legibility and semantic clarity in high-stakes environments. The cool-gray canvas (#F8FAFC) reduces eye strain during extended shifts, while pure white (#FFFFFF) containers establish a clear hierarchy.

- **Canvas:** `#F8FAFC` (Soft cool-gray background)
- **Surfaces:** `#FFFFFF` (Pure white cards and containers)
- **Primary Accent:** `#0284C7` (Medical teal/blue for primary actions and active states)
- **Primary Text:** `#0F172A` (Deep slate for optimal contrast on light backgrounds)
- **Secondary Text:** `#64748B` (Muted slate for labels and metadata)
- **Success / Normal:** `#10B981` (Emerald green for paid statuses, normal vitals, and positive indicators)
- **Warning / Pending:** `#F59E0B` (Amber for pending states and near-expiry alerts)
- **Destructive / Alert:** `#EF4444` (Coral red for critical due dates and urgent flags)

## Typography

The typography stack relies exclusively on **Inter**, a geometric sans-serif engineered for computer screens. Tracking is subtly tightened on larger headlines for a contemporary SaaS feel, while body and label styles prioritize crisp optical sizing at smaller scales.

- **Scale Ratio:** 1.25 (Major Third) for harmonious, compact hierarchy.
- **Weights Used:** Regular (400) for body, Medium (500) for labels and interactive text, and Semibold (600) for structural headers.

## Layout & Spacing

The layout utilizes a 12-column fluid grid system optimized for desktop-heavy clinical workflows, scaling gracefully down to tablet views. 

- **Grid Structure:** 12 columns with 24px (`1.5rem`) gutters and 32px (`2rem`) outer canvas margins on desktop.
- **Density:** Spacing tokens are kept compact to maximize information density. Use `space-sm` and `space-md` for internal component padding to maintain a clean, uncluttered interface.

## Elevation & Depth

Depth is conveyed through a restrained, low-contrast outline and tonal layering approach rather than heavy drop shadows. 

- **Surface Separation:** Pure white cards sit directly on the cool-gray canvas (`#F8FAFC`).
- **Borders:** Use crisp, extremely subtle borders (`#E2E8F0`) to bound cards and input containers.
- **Shadows:** Avoid heavy elevations. If an element floats (such as dropdown menus or modals), apply an ultra-diffused, low-opacity shadow (`0 4px 12px -2px rgba(15, 23, 42, 0.08)`).

## Shapes

The shape language is strictly controlled with soft, professional corners (Roundedness Level 1). 

- **Radius Scale:** Base interactive elements (buttons, inputs) use `0.25rem` (`4px`) or `0.375rem` (`6px`). Larger containers and cards use `0.5rem` (`8px`).
- **Pills:** Reserved exclusively for status chips, badges, and avatars to clearly differentiate them from structural inputs and containers.

## Components

- **Buttons:** Primary actions utilize the medical teal/blue (`#0284C7`) with white text and a `6px` border-radius. Secondary actions are ghost or outlined with slate borders (`#E2E8F0`) and primary text (`#0F172A`).
- **Chips & Badges:** Pill-shaped indicators paired with semantic status colors (emerald, amber, coral) featuring light tinted background counterparts for quick visual scanning.
- **Input Fields:** Clean white backgrounds, subtle slate borders, and `#0F172A` input text. Focus states must feature a 2px solid primary accent ring (`#0284C7`) with zero offset.
- **Cards:** Pure white surfaces on the cool-gray canvas, bound by a 1px border (`#E2E8F0`) with generous internal padding (`space-lg`) to let clinical data breathe.
- **Lists & Tables:** High-density data tables featuring alternating row clarity or clean bottom borders (`#F1F5F9`), with explicit alignment for numerical medical data.
- **Checkboxes & Radios:** Precision-engineered square checkboxes (`4px` radius) with high-contrast checkmarks in primary accent or white-on-primary states.