# Agent Instructions — SEU Campus Food Delivery Platform

When editing or creating any UI view or component in this Vue 3 + Vite repository:

1. **Read [STYLE_BIBLE.md](./STYLE_BIBLE.md) first.** The locked visual design system is **Jiulonghu Heritage (Airy Edition)**.
2. **Use the shared CSS system & reusable components:**
   - Design tokens live in `src/styles/tokens.css` (imported by `src/style.css`). Never hardcode colors or override `--bg-page`, `--brand-primary`, or `--font-*`.
   - Reusable layout/button/form classes (`.seu-page`, `.seu-container`, `.seu-grid-2`, `.seu-btn`, `.seu-input`, `.seu-badge`, etc.) live in `src/styles/components.css`.
   - Reusable Vue 3 primitives live in `src/components/ui/` (`PageHeader`, `BaseCard`, `StatusBadge`, `EscrowCard`, `CountdownBanner`).
3. **Keep breathing room generous:** Keep `46px` minimum button/input heights, `--card-pad` (`1.85rem 2rem`), `24px–32px` grid gaps, and `1.65` body line-height.
4. **Preserve navigation contract in `src/App.vue`:** Do not remove or rename the 8 `<router-link id="..." class="nav-button">` elements (`#home`, `#restaurants`, `#restaurant-menu`, `#orders`, `#order-item`, `#delivery-available`, `#delivery-current`, `#balance`) or their inner `<button type="button">` elements.
5. **Domain accuracy (Jiulonghu Campus):**
   - Module 1 (`RestaurantList`, `RestaurantMenu`, `ClientOrderList`, `ClientOrderItem`): Canteens/stalls, `CampusLocation` (area, cluster, building, room), drop-off preference (`Lobby Shelf` / `Room Door`), `ISoldOutStrategy` (`2nd Choice`, `90s Prompt`, `Auto-Cancel`), and SEU Campus Card escrow (`¥`).
   - Module 2 (`DeliveryAvailableOrder`, `DeliveryCurrentOrder`, `Balance`): Open order pool, Amap campus route, 90-second sold-out `SystemTimer` with walking compensation, anonymous pseudonym chat, drop-off proof photo, 15-minute confirmation window, and dispute escrow freeze.
6. **Verify builds:** Run `npm run build` after changes to confirm Vite compiles cleanly.
