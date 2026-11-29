# MediDesk HDMS — Hospital & Diagnostic Management System

> **Enterprise, 100% Offline-First Hospital, Diagnostic Center & Inpatient Pharmacy ERP** — Engineered by **[Mehedi IT Solution](https://mehediit.com)** (`mehediit.com`) for Bangladesh's healthcare ecosystem.

[![React 19](https://img.shields.io/badge/React-19.3-61DAFB?style=flat-square&logo=react&logoColor=0F172A)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Cloudflare D1](https://img.shields.io/badge/Database-D1%20SQLite-0051C3?style=flat-square&logo=sqlite&logoColor=white)](https://developers.cloudflare.com/d1/)
[![Offline-First PWA](https://img.shields.io/badge/PWA-100%25%20Offline--First-7C3AED?style=flat-square)](https://web.dev/progressive-web-apps/)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=white)](https://github.com/mehedi-it/medidesk-hdms/actions)

### Live Production Demo & 1-Click HR Access

- **Live Production URL:** **[https://medidesk-hdms.mehedi-it-solution.workers.dev/](https://medidesk-hdms.mehedi-it-solution.workers.dev/)**
- **Public Source Repository:** **[https://github.com/mehedi-it/medidesk-hdms](https://github.com/mehedi-it/medidesk-hdms)**

The root entry (`/`) opens directly on the **Unified Royal Purple Login Gate** with **1-Click Demo Role Login** buttons so technical recruiters and clinic evaluators can test every RBAC role immediately:

| Role | Username | Access Scope & Capabilities |
| :--- | :--- | :--- |
| **Admin** | `admin` | Full Hospital ERP, Revenue Analytics, Referral Commissions, Cash Handover & Staff Audit |
| **Reception** | `reception1` | Patient Registration, Diagnostic Test Billing, Barcode Slip Generation & Doctor Serial Queue |
| **Lab** | `lab1` | Sample Collection Tracking, Pathology / Imaging Result Entry & Verified Report Printing |
| **Pharmacy** | `pharmacy1` | Inpatient & Retail Pharmacy POS, FEFO Batch Expiry Alerts & Shift Cash Reconciliation |

---

## Executive Summary & Target Audience

**Target Audience:** Private hospitals, multi-specialty clinics, diagnostic centers, and pathology laboratories across Bangladesh.

Legacy hospital software in Bangladesh typically relies on fragile local LAN servers or expensive Windows VPS hosting that stalls completely whenever ISP broadband drops. **MediDesk HDMS** eliminates both single points of failure by pairing an **installable Offline-First PWA** (`Workbox` + `Dexie.js` IndexedDB) with a **`$0/month` Cloudflare Workers + D1 SQLite edge backend**. Receptionists, lab technologists, and pharmacists continue billing and dispensing at `<1ms` local speed even during total internet outages, then automatically flush queued mutations in a single atomic `D1.batch()` transaction when connectivity returns.

---

## Core Modules & Feature Matrix

| Module | Key Capabilities |
| :--- | :--- |
| **OPD / IPD Patient Registry** | 11-digit Bangladeshi mobile lookup, family member grouping, demographic & blood group records |
| **Diagnostic Test Billing** | Instant `<1ms` test catalog search (`Pathology` / `Imaging`), discount bearer rules (`Center` / `Referrer` / `Split`), barcode slips |
| **Doctor Serial & Queue** | Consultant schedule management, New / Followup / Report fee tiers, live chamber queue tracking |
| **Pathology & Lab Desk** | Sample barcode scanning, status pipeline (`Billed` → `Sample_Collected` → `Result_Entered` → `Verified` → `Delivered`), pre-printed pad margins |
| **Inpatient Pharmacy POS** | FEFO (First-Expired, First-Out) batch allocation, 60-day expiry alerts, strip/box unit conversion |
| **Referral Commissions** | Automated doctor & PC agent commission ledger with voucher payout settlement |
| **Shift Cash Accounting** | Morning / Evening shift opening float, due collection, petty expense tracking, closing variance slip & JSON backup/restore |
| **Unified Design & RBAC** | Light-mode Royal Purple (`#7C3AED`) UI, `16px+` typography (`Inter` + `Noto Serif Bengali`), strict route-level RBAC |

---

## Why Choose MediDesk HDMS? (vs. Traditional Software)

| Capability | Traditional VPS / Desktop Software | MediDesk HDMS Edge PWA |
| :--- | :--- | :--- |
| **Internet Outage Continuity** | Freezes or blocks reception billing | **100% Offline-First PWA** — full billing, search & shift login offline |
| **Search & Billing Latency** | 200ms–1,500ms per SQL round-trip | **`<1ms` In-Memory RAM Index** hydrated from IndexedDB |
| **Monthly Server Cost** | \$25–\$120/mo VPS + Windows/SQL licenses | **`$0/mo` Cloudflare Free Tier** (5-min batched sync + `db.batch()`) |
| **Installation & Devices** | Windows `.exe` installer per PC | **Installable PWA** on Windows, macOS, Android & iOS via browser |
| **Data Portability** | Proprietary locked database dumps | **1-Click Full JSON Backup & Restore** built into Cash Accounts |

---

## System & Offline-First Sync Architecture

```mermaid
flowchart LR
    UI["React 19 + Tailwind v4 UI"] <--> RAM["<1ms In-Memory RAM Search Index"]
    RAM <--> IDB["Dexie.js IndexedDB Mirror + sync_queue Outbox"]
    SW["Workbox Service Worker (App Shell Cache)"] --> UI
    IDB -- "5-Min Batched Flush / Online Event / Sync Now" --> API["POST /api/sync (Hono Edge Worker)"]
    API --> D1["Single-Transaction env.DB.batch() -> Cloudflare D1 SQLite"]
```

---

## End-to-End CI/CD & Deployment Pipeline

```mermaid
flowchart LR
    DEV["Developer Commit"] --> GH["GitHub main Branch"]
    GH --> ACT["GitHub Actions (Node 22)"]
    ACT --> TC["npm run typecheck (tsc --noEmit)"]
    TC --> BUILD["npm run build (Vite + Workbox PWA)"]
    BUILD --> MIG["wrangler d1 migrations apply --remote"]
    MIG --> DEPLOY["wrangler deploy -> Cloudflare Edge Network"]
    DEPLOY --> PWA["Installable PWA Clients (Desktop & Mobile)"]
```

---

## Complete Technical Stack & Folder Structure

- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4, Lucide Icons, `vite-plugin-pwa` (Workbox)
- **Offline Storage & Sync:** Dexie.js 4 (IndexedDB), synchronous `Map` RAM index, 5-minute deduplicated outbox queue, JSON backup/restore
- **Edge Backend:** Hono 4 on Cloudflare Workers, Cloudflare D1 (SQLite) with indexed foreign keys & `db.batch()` transactions

```text
hdms/
├── .github/workflows/deploy.yml   # Automated Node 22 CI/CD + D1 migrations
├── db/migrations/                 # Normalized D1 SQLite schema & indexes
├── public/                        # PWA SVG icons (192x192, 512x512)
├── server/
│   ├── app.ts                     # Hono API router registration
│   ├── worker.ts                  # Cloudflare Workers entry + static asset fallback
│   └── routes/                    # auth, billing, doctors, lab, pharmacy, accounts, sync
└── src/
    ├── db/                        # localDb.ts (Dexie) + searchIndex.ts (<1ms RAM)
    ├── hooks/                     # usePwaInstall.ts + useSyncStatus.ts
    ├── lib/                       # api.ts, cache.ts, syncEngine.ts
    └── pages/                     # LoginPage, Dashboard, Billing, Doctors, Lab, Pharmacy, Accounts
```

---

## Local Development & Deployment Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Typecheck & build production PWA bundle
npm run typecheck
npm run build

# 3. Deploy to Cloudflare Workers
npx wrangler deploy
```

---

## Engineering & Brand Credits

- **Built & Maintained by:** **[Mehedi IT Solution](https://mehediit.com)** | Hotline: `01788326333`
- **Lead Architect:** **[Md Mehedi Sheikh](https://github.com/mdmehedisheikh)**
