# project-web-seu — SEU Campus Food Delivery Platform

Peer-to-peer campus food delivery web application for **Southeast University (Jiulonghu Campus)** built with Vue 3, Vue Router, and Vite.

## Design System & Reusable Templates

- **Style Bible:** See [`STYLE_BIBLE.md`](./STYLE_BIBLE.md) for the locked **Jiulonghu Heritage** aesthetic, color tokens, typography rules, generous spacing standards, and copy-paste page templates.
- **Agent Guide:** See [`AGENTS.md`](./AGENTS.md) for automated coding conventions.
- **CSS Tokens & Utilities:** [`src/styles/tokens.css`](./src/styles/tokens.css) and [`src/styles/components.css`](./src/styles/components.css).
- **Reusable UI Components (`@/components/ui`):** `PageHeader`, `BaseCard`, `StatusBadge`, `EscrowCard`, and `CountdownBanner` in [`src/components/ui/`](./src/components/ui/).
- **Dev Server Port:** Configured to `5174` in [`vite.config.js`](./vite.config.js) (view live component reference on `/`).

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```
