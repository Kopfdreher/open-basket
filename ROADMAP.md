**Yes—switch to `pnpm`.** It is officially supported across the entire Expo stack (`create-expo-app`, Expo CLI, Metro, Expo Build, and Expo Workflows) and requires **zero architectural changes** to the plan.

Expo CLI and Expo Build automatically detect `pnpm` as soon as `pnpm-lock.yaml` is in your repo root. The only `pnpm`-specific requirements are keeping `nodeLinker: hoisted` in `pnpm-workspace.yaml` (which `pnpm create expo-app` configures automatically), pinning your `pnpm` version for cloud builds, and approving any postinstall build scripts required by modern `pnpm` (v10/v11).

---

## 1. Current Expo SDK 58 + `pnpm` Standards

* **Runtime & SDK:** Target **Expo SDK 58** (React Native 0.88, React 19.3, `react-native-web` 0.21) with **Node.js 22.13+, 24.3+, or 26+** (odd-numbered Node versions are unsupported).
* **Continuous Native Generation (CNG):** Never commit `ios/` or `android/` directories. Drive all native capabilities (iOS 27 scene lifecycle, resizable layouts, Android R8 release shrinking, camera/auth entitlements) through `app.config.ts` config plugins.
* **Why `pnpm-workspace.yaml` matters in `pnpm` 11:** Recent `pnpm` versions read linker and build-script settings from `pnpm-workspace.yaml` rather than `.npmrc`. Setting `nodeLinker: hoisted` here prevents Metro and native autolinking resolution errors, while keeping `pnpm`'s global content-addressable store for fast installs and low disk usage.
* **Server Output & Native Tabs:** SDK 58 defaults to `web.output: "server"` (producing `dist/client` and `dist/server` for Expo Hosting API routes) and provides stable `expo-router/native-tabs` for adaptive native tab bars.
* **Unified Supabase Session Storage:** Import `expo-sqlite/localStorage/install` before initializing `@supabase/supabase-js`. It polyfills `localStorage` with SQLite on iOS/Android and becomes a no-op on Web, keeping auth sessions consistent across all three platforms.
* **Expo Hosting Runtime (Cloudflare Workers):** `+api.ts` routes execute on V8 isolates (128 MB memory limit, partial Node.js support). Resize receipt images on-device via `expo-image-manipulator` and stick to Web standard `Request`, `Response`, `fetch`, and `FormData` in server routes.
* **Balanced Fingerprints:** SDK 58 defaults Expo Fingerprint to the `balanced` preset, hashing native modules by package name and version—so routine JS or `pnpm-lock.yaml` updates that do not change native dependencies ship over-the-air via Expo Update instead of triggering full native rebuilds.

---

## 2. Complete Package List & `pnpm` Bootstrap

Install Expo-managed native modules through `pnpm expo install` (so versions match SDK 58 exactly), and install pure JS libraries with `pnpm add`.

| Category | Packages | Purpose |
| --- | --- | --- |
| **Core, Routing & Web** | `expo`, `expo-router`, `react-native-web`, `react-dom`, `expo-linking`, `expo-constants`, `expo-status-bar`, `expo-dev-client`, `expo-updates` | Universal app shell, file-based routing, native tabs, dev builds, and OTA updates. |
| **Supabase & Storage** | `@supabase/supabase-js`, `expo-sqlite`, `expo-secure-store` | Auth, Postgres, Storage, SQLite-backed `localStorage` for sessions, and Keychain/Keystore for optional Open Prices contributor tokens. |
| **Native OAuth** | `expo-apple-authentication`, `@react-native-google-signin/google-signin` | Required for App Store compliance (Apple Guideline 4.8) and low-friction mobile sign-in. |
| **Camera & Receipt Capture** | `expo-image-picker`, `expo-image-manipulator`, `expo-camera`, `expo-file-system` | Photo/gallery capture, client-side JPEG resizing before upload, and live barcode scanning during `/review`. |
| **UI, Icons & Charts** | `react-native-paper`, `react-native-paper-dates`, `phosphor-react-native`, `react-native-svg`, `react-native-safe-area-context` | Material UI (closest match to Vuetify), Phosphor icon family, cross-platform date pickers, and SVG score bars. |
| **State, Data & i18n** | `zustand`, `@tanstack/react-query`, `i18next`, `react-i18next`, `expo-localization`, `zod` | Active receipt draft state, Supabase/OFF query caching, locale detection, and strict runtime validation for OCR payloads. |
| **Quality & Testing** | `typescript`, `eslint-config-expo`, `jest`, `jest-expo`, `@testing-library/react-native` | Strict TypeScript (React Native 0.87+ strict TS API), linting, and unit tests for basket scoring logic. |

### Bootstrap Commands

```bash
# 1. Install EAS CLI globally with pnpm (or use `pnpm dlx eas-cli@latest`)
pnpm add --global eas-cli

# 2. Scaffold with pnpm (creates pnpm-lock.yaml and pnpm-workspace.yaml automatically)
pnpm create expo-app score-my-receipt --template tabs
cd score-my-receipt

# 3. Link Expo Services and provision Supabase
eas login
eas init
eas integrations:supabase:connect   # creates/links Supabase, installs @supabase/supabase-js + expo-sqlite, sets env vars

# 4. Install native Expo modules locked to SDK 58
pnpm expo install expo-dev-client expo-updates expo-secure-store \
  expo-image-picker expo-image-manipulator expo-camera expo-file-system \
  expo-localization expo-apple-authentication react-native-svg \
  react-native-safe-area-context @react-native-google-signin/google-signin

# 5. Install universal JS dependencies
pnpm add zustand @tanstack/react-query react-native-paper \
  react-native-paper-dates phosphor-react-native i18next react-i18next zod

# 6. Install test dependencies
pnpm add -D jest jest-expo @testing-library/react-native

```

*Lockfile hygiene:* Commit `pnpm-lock.yaml` and never commit `package-lock.json` or `yarn.lock`. If `pnpm` flags blocked postinstall scripts during install, review and whitelist only the required packages via `pnpm approve-builds`, which records them in `pnpm-workspace.yaml`.

---

## 3. Target Project Structure & `pnpm`-Ready Configs

Port all non-UI business logic from the Vue repo (`produceReference.json`, Nutri-Score/NOVA/Green-Score calculations, Open Food Facts & OSM Photon API clients) into framework-agnostic TypeScript under `src/domain/` and `src/services/`.

```text
score-my-receipt/
├── .eas/
│   └── workflows/
│       ├── pr-preview.yml              # Web + API preview URL posted to GitHub PRs
│       ├── deploy-web.yml              # Push to main -> Expo Hosting production
│       └── release-mobile.yml          # Push to release/* -> Fingerprint -> Build+Submit or OTA Update
├── pnpm-workspace.yaml                 # nodeLinker: hoisted + approved build scripts
├── pnpm-lock.yaml                      # Single source of truth for local & Expo Build installs
├── package.json                        # packageManager pinned for Corepack + pnpm scripts
├── app.config.ts                       # Dynamic CNG config, plugins, web.output: "server", router origin
├── eas.json                            # development / preview / production profiles with pinned Node + pnpm
├── supabase/
│   └── migrations/
│       └── 0001_init_schema.sql        # profiles, receipts, receipt_items, RLS, receipt-images bucket
└── src/
    ├── app/                            # Expo Router file-based routes
    │   ├── _layout.tsx                 # QueryClientProvider, PaperProvider, AuthProvider + auth guard
    │   ├── +middleware.ts              # Request validation / logging for /api/* routes
    │   ├── (auth)/
    │   │   ├── sign-in.tsx
    │   │   └── sign-up.tsx
    │   ├── (tabs)/
    │   │   ├── _layout.tsx             # NativeTabs (Scan, Review, Score, History, Profile)
    │   │   ├── upload.tsx              # Scan screen (camera / picker + resize + upload)
    │   │   ├── review.tsx              # Shop (OSM Photon), date, currency, line items, barcode scanner
    │   │   ├── score.tsx               # Read-only basket analysis & snapshot persistence
    │   │   ├── history.tsx             # Paginated Supabase receipt history (zero OFF refetches)
    │   │   └── profile.tsx             # Allergen/nutrient prefs, account deletion, optional Open Prices link
    │   └── api/
    │       ├── extract-receipt+api.ts  # Verifies Supabase JWT, runs vision/OCR extraction, validates with Zod
    │       └── delete-account+api.ts   # Server-side user deletion + storage cleanup (App Store requirement)
    ├── domain/                         # Pure TS port of original Vue repo scoring logic
    │   ├── basketAnalysis.ts
    │   ├── produceReference.json       # CIQUAL 2020 + AGRIBALYSE 3.2 snapshot
    │   └── schemas.ts                  # Zod schemas for OCR response & receipt validation
    ├── lib/
    │   ├── supabase.ts                 # `import 'expo-sqlite/localStorage/install'` + createClient
    │   ├── secureToken.native.ts       # expo-secure-store for optional Open Prices token
    │   ├── secureToken.web.ts          # sessionStorage fallback on web
    │   └── uploadFormData.ts           # Blob/File (web) vs { uri, name, type } (native)
    ├── services/
    │   ├── openFoodFactsApi.ts         # Public GET /api/v2/product/{barcode}.json (custom User-Agent on native)
    │   ├── openStreetMapApi.ts         # OSM Photon shop search (NODE / WAY / RELATION)
    │   └── openPricesApi.ts            # Optional contributor uploads (staging vs prod env-gated)
    └── store/
        └── receiptDraftStore.ts        # Zustand in-memory active receipt draft

```

### Core `pnpm` + Expo Configuration Files

```yaml
# pnpm-workspace.yaml
nodeLinker: hoisted

# Managed via `pnpm approve-builds` as needed by native/tooling packages
onlyBuiltDependencies:
  - esbuild

```

```json
// package.json (key fields)
{
  "packageManager": "pnpm@11.29.0",
  "scripts": {
    "start": "expo start",
    "android": "expo run:android",
    "ios": "expo run:ios",
    "web": "expo start --web",
    "export:web": "expo export --platform web",
    "serve:web": "expo serve",
    "lint": "expo lint",
    "typecheck": "tsc --noEmit",
    "test": "jest",
    "doctor": "pnpm dlx expo-doctor@latest"
  }
}

```

```json
// eas.json (current Expo Build / Submit conventions with pnpm pinned)
{
  "cli": {
    "version": ">= 26.0.0",
    "appVersionSource": "remote",
    "requireCommit": true
  },
  "build": {
    "base": {
      "node": "22.23.3",
      "pnpm": "11.29.0",
      "environment": "preview"
    },
    "development": {
      "extends": "base",
      "environment": "development",
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "extends": "base",
      "distribution": "internal"
    },
    "production": {
      "extends": "base",
      "environment": "production",
      "autoIncrement": true
    }
  },
  "submit": {
    "production": {}
  }
}

```

*Important `app.config.ts` detail:* Keep `web.output: "server"` and configure the `expo-router` plugin with `origin: process.env.EXPO_PUBLIC_API_ORIGIN` (your Expo Hosting domain) so relative `fetch('/api/extract-receipt')` calls from iOS and Android resolve to your live Expo Hosting server.

---

## 4. Database, Auth & API Architecture

### Authentication Model (Supabase Primary + Optional Open Prices Link)

* **Primary Login:** Users authenticate with **Supabase Auth** (Email/Password, Sign in with Apple, Google Sign-In). Supabase JWTs natively enforce PostgreSQL Row Level Security (`auth.uid()`), guarantee App Store / Play Store compliance, and keep your app online even if Open Food Facts has downtime.
* **Optional Open Prices Link:** Lives as an opt-in **Connect Open Prices** card in `/profile`. When enabled, the Open Prices bearer token is stored separately via `secureToken.native.ts` (`expo-secure-store`) / `secureToken.web.ts`. When Open Food Facts opens third-party Keycloak OIDC registration, only that card changes.

### Supabase Schema (PostgreSQL + RLS + Private Storage)

* **`profiles`** (`id uuid primary key references auth.users on delete cascade`): `display_name`, `default_currency`, `locale`, `allergen_filters jsonb`, `nutrient_goals jsonb`, `open_prices_opt_in boolean`, `updated_at`. Auto-populated via a Postgres trigger on `auth.users` insert.
* **`receipts`** (`id uuid primary key`, `user_id uuid references auth.users on delete cascade`): `shop_name`, `location_osm_id`, `location_osm_type`, `purchased_at date`, `currency`, `total_amount numeric`, `image_storage_path text`, `open_prices_proof_id text`, `score_snapshot jsonb`, `status`, `created_at`.
* **`receipt_items`** (`id uuid primary key`, `receipt_id uuid references receipts on delete cascade`, `user_id uuid`): `name`, `barcode`, `category_tag`, `unit_price numeric`, `quantity numeric`, `is_verified boolean`, `off_snapshot jsonb` (cached Nutri-Score, NOVA, Green-Score, nutrients, and product image URL so History never refetches Open Food Facts).
* **Private Storage Bucket (`receipt-images`):** Store compressed photos at `{user_id}/{receipt_id}.jpg` with storage RLS restricting read/write access strictly to rows where `(storage.foldername(name))[1] = auth.uid()::text`.

### Expo Hosting API Routes (`+api.ts`)

1. **`POST /api/extract-receipt` (`extract-receipt+api.ts`):** Accepts a client-resized JPEG plus the Supabase Bearer token, verifies the user via `supabase.auth.getUser(token)`, sends the image to your chosen vision/OCR API using an Expo Hosting secret env var (never `EXPO_PUBLIC_*`), validates the structured line-item JSON with **Zod**, and returns the normalized draft to the client.
2. **`DELETE /api/delete-account` (`delete-account+api.ts`):** Verifies the user's JWT, deletes their objects in `receipt-images`, and removes the user via the Supabase Admin API (cascading `profiles`, `receipts`, and `receipt_items`) to satisfy Apple and Google in-app account deletion rules.

---

## 5. Phased Implementation Roadmap (with `pnpm` Commands)

### Phase 0: Foundation, Environments & Dev Build (Days 1–2)

* Run the `pnpm` bootstrap commands above, configure `pnpm-workspace.yaml`, `app.config.ts` (bundle IDs, deep-link `scheme`, plugins), and `eas.json`.
* Create a separate Supabase project (or local Supabase CLI instance) for `development`/`preview` environments using `eas env:set` so test accounts never touch production data.
* Run `pnpm doctor` to verify dependency alignment, then trigger your first cloud development build: `eas build --profile development --platform all`.
* **Exit criteria:** Development build launches on iOS, Android, and Web (`pnpm web`), and reads a test row from Supabase.

### Phase 1: Auth, User Profiles & Navigation Shell (Days 3–5)

* Apply `0001_init_schema.sql` with all tables, signup trigger, RLS policies, and the private `receipt-images` storage bucket.
* Build `(auth)` screens (Email, Apple, Google) and the protected `(tabs)` layout using `expo-router/native-tabs`.
* Implement `/profile` with synced currency/locale/allergen preferences and the `/api/delete-account` deletion flow.
* **Exit criteria:** A user signs up on mobile, updates allergen filters, and sees them synced immediately on Web.

### Phase 2: Port Core Domain Logic & Unit Tests (Days 6–7)

* Port `produceReference.json`, Nutri-Score/NOVA/Green-Score math, and the Open Food Facts / OSM Photon clients into `src/domain/` and `src/services/`.
* Migrate the Vue repo's three test scripts (`test-basket-analysis`, `test-off-category-estimates`, `test-receipt-history`) into Jest test suites.
* **Exit criteria:** `pnpm test`, `pnpm typecheck`, and `pnpm lint` all pass with zero warnings.

### Phase 3: Scan, Review, Score & Synced History (Days 8–14)

* **Scan (`/upload`):** Camera/file picker + `expo-image-manipulator` resize (~1600px JPEG) → upload to private `receipt-images` bucket → call `POST /api/extract-receipt` → look up extracted barcodes on Open Food Facts.
* **Review (`/review`):** Store search via OSM Photon, `react-native-paper-dates` date picker, currency selector, line-item editor, and native `expo-camera` barcode scanner.
* **Score (`/score`):** Render Nutri-Score, NOVA, Green-Score distribution bars (`react-native-svg`), allergen flags, and spend/carbon totals; persist the final snapshot to `receipts` and `receipt_items`.
* **History (`/history`):** Paginated React Query feed reading cached `off_snapshot` and short-lived signed image URLs from Supabase.
* **Exit criteria:** Full receipt lifecycle works on iOS, Android, and Web; reopening a receipt in History makes zero Open Food Facts API calls.

### Phase 4: Optional Open Prices Contributor Module (Days 15–17)

* Add the opt-in **Connect Open Prices** card in `/profile`, targeting Open Prices staging (`prices.openfoodfacts.net`) during development.
* Store the Open Prices bearer token via `secureToken.native.ts` / `secureToken.web.ts`.
* Add a **Submit verified prices** button in `/review` executing `POST /proofs/upload` → `PATCH /proofs/{id}` → `POST /prices`, storing `open_prices_proof_id` on `receipts` to prevent duplicate submissions.
* **Exit criteria:** Unlinked users complete the full app without touching Open Prices; linked contributors submit verified prices cleanly.

### Phase 5: CI/CD Automation, Release Verification & Launch (Days 18–21)

* Add `.eas/workflows/pr-preview.yml`, `deploy-web.yml`, and `release-mobile.yml` (built-in `eas/install_node_modules` detects `pnpm-lock.yaml` automatically).
* Verify the production web bundle locally with `pnpm export:web && pnpm serve:web`, then deploy to Expo Hosting (`eas deploy --prod`) and attach your custom domain.
* Run **release-profile Android builds** specifically to verify Android R8 minification does not strip native modules, Supabase, or SVG code, and test iOS 27 resizable layouts.
* Complete initial manual `.aab` submission to Google Play Console and App Store Connect privacy/metadata setup, then hand off ongoing releases to `release/*` Expo Workflows.

---

## Current Progress & Next Steps

- **Completed**:
  - `pnpm` workspace, EAS config (`eas.json`, `app.json` plugins/bundle IDs), and iOS dev client build.
  - Jest config (`jest-expo`) in `package.json`.
  - Supabase client (`lib/supabase.ts`), `AuthContext` (`contexts/AuthContext.tsx`), root providers & route guard (`app/_layout.tsx`), and placeholder `app/(auth)/sign-in.tsx`.
  - Server API routes (`app/api/extract-receipt+api.ts` using Open Food Facts / Open Prices API, and `app/api/delete-account+api.ts`).
- **Next**:
  - Wire up sign-in methods in `app/(auth)/sign-in.tsx` (Email/Password or Magic Link, Apple Sign-In, Google Sign-In) with Supabase Auth.
  - Proceed with Phase 1–2 receipt capture, OCR/review, and scoring flow.
- **Reference Project**:
  - Match the behavior and architecture of the original Vue app in `../score-my-receipt/` (without importing any files from it; all code remains self-contained in `open-basket`).
