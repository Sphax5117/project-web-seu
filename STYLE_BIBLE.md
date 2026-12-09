# SEU Campus Food Delivery Platform — Style Bible ("Jiulonghu Heritage")

This document is the single source of truth for the visual aesthetic, spacing, typography, color tokens, and reusable Vue 3 components of the **SEU Campus Food Delivery Platform** (Jiulonghu Campus). Every human contributor and AI coding agent **must** follow these rules so all pages feel cohesive, trustworthy, and spacious.

---

## 1. Aesthetic Direction — Jiulonghu Heritage (Airy Edition)

- **Personality:** Warm, trustworthy, institutional-meets-editorial. Inspired by Southeast University's pine green heritage, Jiulonghu campus autumn ginkgo gold, and crisp paper canteen menus.
- **Breathing-Room Philosophy:** Never crowd text, cards, or buttons. Every page should feel calm and effortless to scan while walking between dorms, classrooms, and canteens.
- **Live Reference Playground:** `/` (`src/components/HomePage.vue`) renders live, interactive examples of every pattern below.

---

## 2. Color & Semantic Token Reference (`src/styles/tokens.css`)

**Rule:** Never hardcode hex colors in Vue components. Always reference the CSS custom properties below.

### Surfaces & Ink
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-page` | `#F9F6F0` | Warm Ginkgo Paper canvas (`--bg-pattern` adds soft radial tint) |
| `--bg-surface` | `#FFFFFF` | Primary cards (`BaseCard` / `.seu-card`) |
| `--bg-elevated` | `#F3EDE2` | Nested sub-panels (`.seu-subpanel`), inputs, cart item rows |
| `--bg-subtle` | `#EAE2D3` | Segmented control tracks, hover backgrounds |
| `--text-primary` | `#18221D` | Headings, primary labels, prices |
| `--text-secondary` | `#48574F` | Subtitles, descriptions, field labels |
| `--text-muted` | `#738279` | Timestamps, secondary metadata, eyebrows |

### Brand & Domain States
| Token Group | Key Tokens | Domain Usage |
| :--- | :--- | :--- |
| **Brand Primary** | `--brand-primary: #14452F`, `--brand-accent: #D98A1C`, `--brand-soft: #E5EFE9` | Primary CTAs, SEU emblem, runner payout pills, active tabs |
| **Escrow / Trust** | `--escrow-bg: #E4F0EA`, `--escrow-fg: #14452F`, `--escrow-border: #B8D4C5` | `PENDING`, `HELD`, `DELIVERED_15M`, `SEU_VERIFIED`, SEU Campus Card panels |
| **Success / Payout** | `--success-bg: #E3F5EB`, `--success-fg: #16653B`, `--success-border: #A8DFC0` | `OPEN`, `PICKED_UP`, `COMPLETED`, `RELEASED`, `RESOLVED` |
| **Warning / Timer** | `--warning-bg: #FEF3DC`, `--warning-fg: #945605`, `--warning-border: #F2CE85` | `SOLD_OUT_90S`, `PROMPT_90S`, active 90s / 15m `CountdownBanner` |
| **Danger / Dispute** | `--danger-bg: #FCEAEA`, `--danger-fg: #A62929`, `--danger-border: #EEB8B8` | `FROZEN_DISPUTE`, `DISPUTED`, `CANCELLED`, `SOLD_OUT` |

---

## 3. Typography & Numeric Formatting

Loaded in `index.html`:
- **Display (`--font-display`):** `'Fraunces', Georgia, 'Songti SC', serif` — Page titles (`h1`), section headings (`h2`, `h3`), stall names.
- **Body (`--font-body`):** `'Plus Jakarta Sans', 'PingFang SC', 'Hiragino Sans GB', sans-serif` — Set at `16px` base with `--leading-body: 1.65`.
- **Monospace (`--font-mono` / `.mono`):** `'JetBrains Mono', monospace` — **Mandatory** for:
  - Currency & fees (`¥15.00`, `+¥3.50`)
  - Countdowns & ETAs (`01:24`, `14:32`, `ETA 14m`)
  - IDs & locations (`#SEU-8841`, `#TX-9042`, `21324XXXX`, `580m`)
  - Status badges and uppercase eyebrow labels

---

## 4. Spatial Rhythm & Breathing-Room Standards

Follow these minimums on every screen:
1. **Page Container (`.seu-container`):** `max-width: 1200px`, generous padding `2.5rem 2rem 4.5rem` (`40px 32px 72px`) on desktop.
2. **Grid Gaps:** `.seu-grid-2` uses `2rem` (`32px`); `.seu-grid-3` uses `1.5rem` (`24px`).
3. **Card Padding (`--card-pad`):** `1.85rem 2rem` (`1.35rem` on mobile), with `--card-gap: 1.4rem` between internal sections.
4. **Buttons (`.seu-btn`):** Minimum height `46px`, padding `0.75rem 1.4rem` (`52px` / `0.92rem 1.8rem` for `.seu-btn-lg`), and `0.9rem` gap inside `.seu-btn-row`.
5. **Inputs & Selects (`.seu-input`, `.seu-select`):** Minimum height `46px`, padding `0.7rem 1rem`, with `0.48rem` gap between label and control inside `.seu-field`.
6. **Readable Paragraphs:** Body copy uses `line-height: 1.65`; subtitles cap around `64ch` for comfortable reading width.

---

## 5. Global `.seu-*` CSS Classes (`src/styles/components.css`)

- **Layout:** `.seu-page`, `.seu-container`, `.seu-grid-2`, `.seu-grid-3`, `.seu-stack-sm`, `.seu-stack`, `.seu-stack-lg`, `.seu-row`, `.seu-between`, `.seu-divider`
- **Typography:** `.seu-eyebrow`, `.seu-title`, `.seu-subtitle`, `.seu-muted`, `.mono`
- **Surfaces:** `.seu-card`, `.seu-subpanel`
- **Buttons:** `.seu-btn-row`, `.seu-btn` + sizes (`.seu-btn-sm`, `.seu-btn-lg`) + variants (`.seu-btn-primary`, `.seu-btn-accent`, `.seu-btn-secondary`, `.seu-btn-ghost`, `.seu-btn-success`, `.seu-btn-danger`)
- **Forms:** `.seu-field`, `.seu-label`, `.seu-input`, `.seu-select`, `.seu-textarea`, `.seu-segmented` (`is-full`)
- **Badges:** `.seu-badge` + tones (`.seu-badge-brand`, `.seu-badge-escrow`, `.seu-badge-success`, `.seu-badge-warning`, `.seu-badge-danger`, `.seu-badge-neutral`)

---

## 6. Reusable Vue UI Components (`@/components/ui`)

Import from `@/components/ui`:
```js
import {
  PageHeader,
  BaseCard,
  StatusBadge,
  EscrowCard,
  CountdownBanner,
} from "@/components/ui";
```

| Component | Props | Slots | Purpose |
| :--- | :--- | :--- | :--- |
| `PageHeader` | `eyebrow`, `title` (req), `subtitle` | `#actions` | Standard page top header with generous `2rem` bottom margin |
| `BaseCard` | `variant` (`surface` \| `elevated` \| `escrow` \| `warning` \| `danger`), `tag` | `#header`, default, `#footer` | Airy card wrapper with optional header/footer dividers |
| `StatusBadge` | `status`, `tone` (override), `label` (override), `mono` (default `true`) | default | Auto-maps domain statuses (`PENDING`, `ACCEPTED`, `SOLD_OUT_90S`, `FROZEN_DISPUTE`, etc.) to semantic colors |
| `EscrowCard` | `seuId`, `foodCost`, `deliveryFee`, `escrowStatus`, `transactionId`, `note` | `#actions` | Embossed SEU Campus Card escrow summary + fee breakdown |
| `CountdownBanner` | `title` (req), `description`, `secondsLeft` (req), `totalSeconds`, `urgent`, `tag` | `#actions` | Live `MM:SS` progress banner for 90s sold-out & 15m receipt timers |

---

## 7. Copy-Paste Page Starter Template

Use this structure when building any new route view (`RestaurantList.vue`, `DeliveryAvailableOrder.vue`, `Balance.vue`, etc.):

```vue
<script setup>
import { BaseCard, PageHeader, StatusBadge } from "@/components/ui";
</script>

<template>
  <div class="seu-page">
    <div class="seu-container seu-stack-lg">
      <PageHeader
        eyebrow="MODULE · ROUTE CONTEXT"
        title="Page Title in Fraunces"
        subtitle="Clear, calm description with comfortable 1.65 line-height."
      >
        <template #actions>
          <button type="button" class="seu-btn seu-btn-primary">Primary Action</button>
        </template>
      </PageHeader>

      <div class="seu-grid-2">
        <BaseCard>
          <template #header>
            <div class="seu-between">
              <h3>Section Card</h3>
              <StatusBadge status="PENDING" />
            </div>
          </template>

          <p class="seu-muted">Card body content with generous breathing room.</p>

          <template #footer>
            <div class="seu-btn-row">
              <button type="button" class="seu-btn seu-btn-secondary">Secondary</button>
              <button type="button" class="seu-btn seu-btn-primary">Confirm</button>
            </div>
          </template>
        </BaseCard>
      </div>
    </div>
  </div>
</template>
```

---

## 8. Do / Don't Checklist

- **DO** wrap every page in `<div class="seu-page"><div class="seu-container seu-stack-lg">...</div></div>`.
- **DO** use `PageHeader`, `BaseCard`, `StatusBadge`, `EscrowCard`, and `CountdownBanner` before writing custom card/badge markup.
- **DO** apply `.mono` to all prices (`¥`), timers (`MM:SS`), order/transaction IDs, and distances.
- **DO** preserve all existing `router-link` `id` attributes and inner `<button>` elements in `src/App.vue`.
- **DON'T** hardcode hex colors, `px` border-radii, or tight `< 40px` primary buttons.
- **DON'T** compress grid gaps below `24px` (`--space-6`) or remove vertical padding between headings, paragraphs, and action rows.
- **DON'T** expose real names, phone numbers, or WeChat IDs in buyer/runner UI — always display masked `pseudonym` aliases (`GinkgoRunner_07`, `PineBuyer_23`).
