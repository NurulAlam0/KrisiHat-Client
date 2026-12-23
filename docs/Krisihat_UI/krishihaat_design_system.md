---
name: "KrishiHaat — Harvest Marketplace Design System"
description: "Editorial, warm, and trustworthy design system for KrishiHaat, a Bangladesh-based farm-to-home harvest pre-order marketplace."
---

## Overview

KrishiHaat connects verified Bangladeshi farmer groups directly with households through seasonal harvest pre-orders. The visual identity is editorial, contemporary, and grounded in natural agricultural warmth—pairing crisp serif headlines with clean humanist sans-serif body copy on a warm cream canvas. Subtle 1px borders, natural daylight photography, and restrained elevation create a trustworthy marketplace that avoids generic SaaS clutter, heavy gradients, glassmorphism, or decorative blobs.

## Colors

The palette centers on Deep Forest Green (`#234B35`) and Natural Green (`#527B45`) for primary brand actions and trust signals, set against a Warm Cream (`#F7F5ED`) background and Soft White (`#FFFFFF`) card surfaces. Earth Brown (`#A86F43`) provides warm agricultural accents for seasonal harvest dates and provenance highlights.

- **Deep Forest Green (`#234B35`):** Primary brand color, primary CTAs, active navigation indicators, and high-contrast editorial bands.
- **Natural Green (`#527B45`):** Secondary brand green for availability badges, verified farmer indicators, and subtle hover states.
- **Warm Cream (`#F7F5ED`):** Primary page background for a tactile, paper-like editorial feel.
- **Soft White (`#FFFFFF`):** Elevated card surfaces and sticky navigation bar.
- **Earth Brown (`#A86F43`):** Warm earth accent for seasonal highlights, step connectors, and subtle provenance tags.

```yaml
colors:
  deep-forest-green: "#234B35"
  natural-green: "#527B45"
  warm-cream: "#F7F5ED"
  soft-white: "#FFFFFF"
  earth-brown: "#A86F43"
  primary-text: "#252B25"
  muted-text: "#777D72"
  success: "#2E6F40"
  warning: "#98653D"
  error: "#BA1A1A"
  light:
    primary: "#234B35"
    on-primary: "#FFFFFF"
    primary-container: "#DCE9DF"
    on-primary-container: "#163322"
    secondary: "#527B45"
    on-secondary: "#FFFFFF"
    secondary-container: "#EBF3EA"
    on-secondary-container: "#234B35"
    tertiary: "#865229"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#F7EAE0"
    on-tertiary-container: "#4E2601"
    background: "#F7F5ED"
    on-background: "#252B25"
    surface: "#F7F5ED"
    on-surface: "#252B25"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F1E9"
    surface-container: "#EAE8E0"
    surface-container-high: "#E4E3DB"
    on-surface-variant: "#52584E"
    outline: "#777D72"
    outline-variant: "#D9D6CA"
```

## Typography

**Crimson Pro** brings editorial authority and warmth to display and section headlines, while **PT Sans** delivers crisp legibility for harvest metadata, pricing, and body copy. **Spline Sans Mono** is reserved for batch codes and tabular numeric indicators.

```yaml
typography:
  display-lg:
    fontFamily: "Crimson Pro"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 62px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Crimson Pro"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Crimson Pro"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Crimson Pro"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Crimson Pro"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.6px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop uses a centered 12-column max-width container (`max-w-[1280px]`) inside a 1440px viewport with generous vertical section rhythm (`64px`–`96px`). Mobile (`390px`) collapses multi-column grids to a single column with `20px` horizontal page padding and touch-friendly `44px+` interactive targets.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 20px
```

## Elevation & Depth

Surfaces rely on tonal contrast between Warm Cream (`#F7F5ED`) and Soft White (`#FFFFFF`), paired with crisp `1px` borders (`#D9D6CA`) and soft, natural shadows on hover (`0 8px 24px rgba(35, 75, 53, 0.08)`). No glassmorphism, backdrop-blur, or heavy drop shadows.

## Shapes

Clean geometric corners with subtle warmth: `8px` for buttons and badges, `12px` for harvest cards and editorial photography frames, and `9999px` for status pills.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are understated and tactile, using color, opacity, and subtle 2px vertical lifts on card hover. Nothing loops or distracts from the produce photography.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Warm, direct, and grounded in Bangladeshi agricultural reality. Use sentence case for descriptions, title case for crop names and section headings, and clear action verbs ("Explore Harvests", "Reserve Quantity", "View Details"). Prices always use `৳` or `BDT` with `/ kg` and tabular numerals.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Skeleton** → `@components/skeleton.html` — `skeleton-text`, `skeleton-card`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
