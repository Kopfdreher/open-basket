# Open Basket

**Open Basket** is a cross-platform mobile and web app (iOS, Android, and Web) that turns grocery receipts into actionable nutritional, environmental, and spending insights. Scan or upload a receipt, verify line items, and get an instant health and sustainability breakdown of your shopping basket—while optionally contributing verified product prices back to the open-source **Open Prices** database.

## Core Features

- **Receipt Scanning & AI Extraction** — Capture receipts via camera or file upload. Images are resized on-device and processed through a serverless vision/OCR pipeline with strict schema validation.
- **Interactive Receipt Review** — Edit extracted line items, scan missing product barcodes with the device camera, and tag store locations using OpenStreetMap (OSM Photon).
- **Basket Health & Sustainability Scoring** — Cross-references products against **Open Food Facts** and reference food databases (CIQUAL / AGRIBALYSE) to compute **Nutri-Score**, **NOVA** processing levels, **Green-Score**, carbon footprint, and personal allergen alerts.
- **Synced Receipt History** — Persists receipt snapshots, product metadata, and private receipt images in Supabase so past trips load instantly across devices.
- **Optional Open Prices Contributions** — Link an Open Prices contributor account to submit verified receipt proofs and item prices to the Open Food Facts ecosystem.

## Tech Stack

- **App Shell:** Expo SDK 58, React Native, Expo Router (native tabs + server output), `pnpm` with Continuous Native Generation (CNG).
- **UI & State:** `react-native-paper`, Phosphor icons, `react-native-svg` visualizations, Zustand (draft state), and TanStack React Query (caching).
- **Backend & Auth:** Supabase (PostgreSQL with Row-Level Security, private storage buckets, SQLite-backed session persistence) with Email, Apple, and Google Sign-In.
- **API & CI/CD:** Expo Hosting (`+api.ts` routes on Cloudflare Workers) for OCR extraction and account deletion, paired with EAS Build and EAS Workflows for automated web and mobile releases.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start the development server (iOS, Android, Web)
pnpm start

# Run quality checks
pnpm exec tsc --noEmit && pnpm exec expo lint && pnpm exec jest
```
