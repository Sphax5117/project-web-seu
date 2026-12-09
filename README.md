# SEU Campus Food Delivery Platform (Jiulonghu Campus)

Full-stack peer-to-peer campus food delivery platform built with **Vue 3**, **Node.js + Express + Socket.IO**, and **MySQL**, implementing the UML Project Report (UC-01 through UC-06) and the **Jiulonghu Heritage (Airy Edition)** design system (`STYLE_BIBLE.md`).

> **Scope note:** Per project specification, pre-approved 2nd-choice dish substitution is omitted; sold-out handling uses either **90s Live Prompt (`PROMPT_90S`)** or **Auto-Cancel (`AUTO_CANCEL`)**.

---

## Project Structure

```text
project-web-seu/
├── database/
│   ├── schema.sql                  # 13 MySQL tables (UML Section 4.3)
│   └── seed.sql                    # Jiulonghu canteens, stalls, menu items, demo accounts
├── public/demo-photos/             # Built-in SVG proof photos for live demos
├── scripts/
│   └── init-db.js                  # Creates & seeds MySQL database (npm run db:init)
├── server/
│   ├── index.js                    # Express + Socket.IO + LAN IP discovery + SPA static host
│   ├── config/
│   │   ├── env.js                  # Dotenv config
│   │   └── db.js                   # mysql2/promise pool + withTransaction()
│   ├── middleware/
│   │   ├── auth.js                 # scrypt password hash, HMAC token, role/verified guards
│   │   └── upload.js               # Multer image uploads to /uploads
│   ├── adapters/
│   │   ├── SEUCampusPayAdapter.js  # ISEUPaymentGateway (escrow hold/adjust/release/refund/split)
│   │   └── AmapAdapter.js          # INavigationService (Jiulonghu walking routes & landmarks)
│   ├── strategies/
│   │   └── SoldOutStrategy.js      # ISoldOutStrategy (PromptBuyerStrategy & AutoCancelStrategy)
│   ├── services/
│   │   ├── AuditLogger.js          # AuditLogger writing to sys_audit_log
│   │   ├── SocketHub.js            # Real-time Socket.IO room broadcaster
│   │   └── SystemTimer.js          # Active 90s sold-out & 15m delivery confirmation timers
│   ├── controllers/
│   │   ├── AuthController.js       # Login, register, demo accounts, Admin verifyUser
│   │   ├── CanteenController.js    # Canteens & stall menus
│   │   ├── OrderController.js      # UC-01..UC-05 order lifecycle & anonymous chat
│   │   ├── DisputeController.js    # UC-05/UC-06 dispute freeze & Admin arbitration
│   │   └── BalanceController.js    # Campus Card balance, top-up & escrow ledger
│   └── routes/api.js               # REST API router
├── src/
│   ├── styles/                     # tokens.css & components.css (Jiulonghu Heritage)
│   ├── components/ui/              # PageHeader, BaseCard, StatusBadge, EscrowCard, CountdownBanner
│   ├── components/shared/          # OrderChatPanel, CampusRouteMap, PhotoUploader
│   ├── services/                   # api.js (relative /api client), socket.js
│   ├── stores/auth.js              # sessionStorage-backed auth & live Socket.IO toasts
│   ├── router/index.js             # Vue Router routes
│   ├── App.vue                     # Preserved 8 nav buttons + Admin + user bar + toasts
│   └── components/                 # HomePage, RestaurantList, RestaurantMenu, ClientOrderList,
│                                   # ClientOrderItem, DeliveryAvailableOrder, DeliveryCurrentOrder,
│                                   # Balance, AdminDashboard, NotFound
└── uploads/                        # Uploaded receipt/drop-off/dispute photos
```

---

## Setup & Running Locally

### 1. Prerequisites
- Node.js 22+
- MySQL 8+ running locally on `127.0.0.1:3306` (default `root` with empty password; customize in `.env` from `.env.example` if needed)

### 2. Install & Initialize MySQL
```bash
npm install
npm run db:init
```

### 3. Run in Demo Mode (Recommended for Presentation)
```bash
npm run start:demo
```
This builds the Vue 3 production bundle into `dist/` and starts the unified Express + Socket.IO server on **`0.0.0.0:3000`**, printing both `http://localhost:3000` and your LAN IP URL (`http://<LAN_IP>:3000`).

For hot-reload development:
```bash
npm run dev:all
```

---

## Demo Accounts (Password: `seu2026`)

| Role | Pseudonym | SEU ID | Verification |
| :--- | :--- | :--- | :--- |
| Ordering Student | `PineBuyer_23` | `213240101` | Verified |
| Delivering Runner | `GinkgoRunner_07` | `213240202` | Verified |
| Platform Admin | `SEU_Admin_01` | `900000001` | Verified |
| Pending Student | `MapleStudent_88` | `213240303` | Unverified (for Admin `verifyUser` demo) |

---

## Two-Laptop Presentation Runbook (SEU Wi-Fi or Hotspot)

1. Connect **Tom's laptop** (host) and **Kolia's laptop** to the same Wi-Fi or phone hotspot.
2. On Tom's laptop, run `npm run start:demo`. Note the printed LAN URL (also displayed on the Home page), e.g. `http://192.168.1.42:3000`.
3. **Tom's laptop** opens `http://localhost:3000` and clicks **Use Account** on `PineBuyer_23` (Ordering Student).
4. **Kolia's laptop** opens `http://192.168.1.42:3000` and clicks **Use Account** on `GinkgoRunner_07` (Delivering Runner).
5. **Live Flow:**
   - Tom browses **RestaurantList** → **Restaurant Menu #1**, picks dorm cluster/room, selects `90s Live Prompt`, and authorizes escrow.
   - Kolia's **DeliveryAvailable** pool updates live via Socket.IO; Kolia accepts the order.
   - Both exchange messages in the **Anonymous Pseudonym Chat** (no real names/phone numbers shown).
   - Kolia can either **Mark Sold Out** (triggering Tom's live 90s replacement prompt) or upload a canteen receipt, follow the **Amap Campus Route**, and upload a drop-off proof photo.
   - Tom confirms receipt within the 15-minute window to release funds to Kolia's Campus Card (or freezes escrow to demo Admin arbitration on `/admin`).
