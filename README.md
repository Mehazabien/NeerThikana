# NeerThikana (নীরঠিকানা)

Course-demo smart property and rental platform for Bangladesh, built with **Node.js + Express** and a vanilla **HTML/CSS/JS** frontend.

> **Important Demo & Runtime Notice:**
> - All **107 listings**, **64 districts**, and **121 seeded reviews** (`is_sample: true`) are **course-demo sample data** — they have not been independently verified against real-world documents or NID records.
> - **Runtime data store:** `data/store.json` is the active runtime store. The SQL files under `database/` are **design-only schema/seed artifacts** unless you provision MySQL and migrate the remaining JSON-backed modules (`messages`, `appointments`, `leases`, `reviews`, `dmp`, `payments`, `subscriptions`).
> - **Vercel / serverless deployments:** Vercel's filesystem is read-only. Browsing, login/logout (stateless virtual Demo Tenant / Demo Landlord and env-configured Admin), search, map, calculator, and pricing preview work cleanly; write endpoints return a controlled HTTP **`503 READ_ONLY_STORE`** until an external database is connected.
> - **SMS OTP:** Disabled (`503`) unless an SMS provider (`SMS_PROVIDER=twilio` or `webhook`) is configured via environment variables. No OTP codes are ever returned or displayed on screen.
> - **Payments:** Simulated demo checkout only — never enter real bKash, Nagad, or card PINs/numbers.

---

## Features & Pages

| Route | Access | Description |
| :--- | :--- | :--- |
| `/` | Public | Login-gated editorial landing page with live stats from `/api/properties/meta/stats` (107 sample homes, 64 districts, 3.6/5 avg Reality Score) and illustrative photography. |
| `/login` | Public | Isolated **Demo Tenant** & **Demo Landlord** virtual sessions (`HttpOnly; SameSite=Lax` signed cookie), env-configured **Administrator** login, and Tenant/Landlord signup choice when SMS OTP is enabled. |
| `/search` | Signed-in | Total monthly cost search (slider ceiling dynamically synced to **৳95,000**), 64-district filter, category/gas/lift/Reality Score filters, featured-first default sort, and `score · count` / `No Reality Score yet` badges. |
| `/map` | Signed-in | Interactive Leaflet map showing rounded **approximate** neighborhood pins (2 decimal places) with deterministic jitter for overlapping pins. |
| `/property?id=X` | Signed-in | Itemized estimated monthly cost sheet, separate **Reality Score** (5-category avg) and **Overall Tenant Rating** (star avg), Sample/Community/Verified review labels, unified `Verification pending` status, and masked contact/exact-address privacy rules. |
| `/messages` | Signed-in | Participant-scoped messaging threads (not WebSocket real-time; standard request/refresh). |
| `/appointments` | Signed-in | Visit request scheduling (rejects past dates, self-bookings, duplicate slots, and invalid status transitions). |
| `/leases`, `/lease-view` | Signed-in | Tenancy agreement drafts requiring explicit tenant acceptance via `/api/leases/:id/accept` to activate, plus print stylesheet. |
| `/dmp-form`, `/dmp-view` | Signed-in | Printable DMP tenant-information form template (starts blank with optional clearly fictional sample prefill; NID/phone/enum validated). |
| `/calculator` | Public | Stateless bachelor mess & flatshare rent/utility split calculator (defaults to current month) with WhatsApp/Messenger copy summary. |
| `/pricing`, `/checkout` | Public / Signed-in | **Free Starter** (`৳0/mo`: 2 listings, 1 DMP form/mo), **Pro Landlord** (`৳999/mo`: 10 listings, unlimited DMP forms), **Enterprise Builder** (`৳2,499/mo`: unlimited listings, unlimited DMP forms + bulk templates). Landlord/team seats (1 / 3 / 10) are **planned / display-only** and not enforced yet. Promotions: **Featured Listing Badge** (`৳499`, 14 days) and **Featured Search Placement** (`৳899`, 30 days) — expired promotions automatically stop boosting search order. Demo accounts are read-only (`403 DEMO_READ_ONLY` on all writes). |
| `/inventory`, `/post-property` | Landlord / Admin | Property CRUD with server-side plan-limit enforcement and district/floor/cost/URL validation. |
| `/admin` | Admin only | Server-protected dashboard reconciled from the same stats & Reality Score helpers (`401` logged-out API / `302` page, `403` non-admin). |

---

## Security Architecture
- **Signed expiring `HttpOnly`, `SameSite=Lax` (`Secure` in production) session cookies** (`nt_session`).
- **No hardcoded admin password or secret** — configure `SESSION_SECRET`, `ADMIN_EMAIL`, and scrypt `ADMIN_PASSWORD_HASH` via environment variables (see `.env.example`).
- **CSRF double-submit protection** (`nt_csrf` + `X-CSRF-Token`) and same-origin checks on cookie-authenticated mutations.
- **IDOR / ownership authorization** across inventory, messages, appointments, leases, DMP forms, payments, reviews, and subscriptions.
- **Contact & location privacy:** full phone numbers, exact `area_address`, and exact GPS coordinates are hidden by default (and for demo accounts) and revealed only to env-admin, the owning landlord, or a non-demo tenant with an existing conversation or accepted/completed visit.
- **XSS & CSP:** strict `Content-Security-Policy` (`script-src 'self' https://unpkg.com`), output escaping/`textContent`, and validated `http`/`https` image URLs.

---

## Running Locally & Testing

```bash
npm install
npm start       # http://localhost:3000
npm test        # runs committed automated security, pricing, validation, and trust suite
```

See `.env.example` for optional `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, `ENABLE_DEMO_ACCOUNTS`, and `SMS_PROVIDER` variables. Never commit `.env` or secrets.
