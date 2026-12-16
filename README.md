# Ankur

A bilingual (**Bengali-first** `bn` + **English** `en`) farm-to-shop mobile ecosystem built with **Expo**, **React Native**, **React Native Web**, and **Turborepo**. All three role-specific apps share a common design & data package and are presented through a unified mobile onboarding interface.

---

## Apps Overview

### 1. Farmer App (`apps/farmer`)
A voice-first portal designed for farmers with minimal typing/reading friction (`#1D4C35` botanical green on `#F6F7F2`).
- **Voice Onboarding (`VoiceRegistrationScreen`)**: Voice-guided name registration, automatic live GPS location detection (`useLiveLocation`), and one-tap current-SIM mobile confirmation.
- **Home & Harvests (`HomeScreen`, `AddHarvestScreen`)**: Highlights pending shop orders, voice/photo harvest listing, daily tasks, and market rates.
- **Orders, Earnings & Help (`OrdersScreen`, `MoneyScreen`, `HelpScreen`)**: Accept/decline orders, prepare crates for pickup, track payouts, and ask the voice assistant for help (`expo-speech`).

### 2. Buyer / Shop App (`apps/buyer`)
A wholesale produce sourcing & order management app for shop owners (`#08233F` navy on `#F5F6FA`).
- **Store Onboarding (`BuyerAuthScreen`)**: Shop & owner sign-in with automatic live GPS store location tracking, default current-SIM selector, and OTP verification.
- **Overview & Store (`BuyerHomeScreen`, `BuyerStoreScreen`)**: Daily spend KPIs, active order summaries, and quick actions (buy again, find farmers, invoices).
- **Orders & Fulfillment (`BuyerOrdersScreen`, `BuyerFulfillmentViews`)**: Create produce requests, review farmer matches, track live delivery ETA, and confirm receipt.
- **Insights (`BuyerInsightsScreen`)**: Weekly spend and on-time delivery analytics.

### 3. Delivery Rider App (`apps/rider`)
A logistics & route-tracking app for pickup and delivery drivers (`#133C3B` teal on `#F4F7F7`).
- **Rider Onboarding (`RiderAuthScreen`)**: Rider & vehicle sign-in with automatic live route GPS tracking, default current-SIM selector, and OTP verification.
- **Trips & Route (`RiderHomeScreen`, `RiderTripScreen`)**: Assigned pickup/delivery queue and step-by-step trip stage progression (`assigned` → `picked_up` → `in_transit` → `delivered`) with optional audio guidance.
- **Earnings (`RiderEarningsScreen`)**: Daily trip count and payout summary.

---

## Interface & Unified Entry Point

- **Unified Mobile Web Wrapper ([public/index.html](file:///home/madcoderme/Projects/farm2shop-ai/public/index.html))**:
  - Defaults to **Bengali (`bn`)** with an instant `বাংলা | EN` toggle.
  - Presents a single unified mobile app experience (iPhone-style frame on desktop, fullscreen `100dvh` on mobile) that asks visitors which role they want to sign up as (**Farmer**, **Buyer / Shop**, or **Delivery Rider**) and loads the corresponding Expo Web app (`/farmer`, `/buyer`, `/rider`).
  - Includes an **Export PNG** (`PNG ডাউনলোড`) button powered by `html2canvas` with CSSOM style serialization to capture the mobile frame and active app view.
- **Shared Package ([packages/shared](file:///home/madcoderme/Projects/farm2shop-ai/packages/shared))**:
  - Role-specific theme palettes (`COLORS`, `BUYER_COLORS`, `RIDER_COLORS`), bilingual dictionaries (`bn` / `en`), `LanguageToggle`, `FloatingAiButton`, `useLiveLocation`, and mock domain data.

---

## Use of AI Tools

- **Autonomous End-to-End AI Agents**: In the app, AI agents can perform the whole procedure on behalf of the user when instructed—from voice-guided registration and harvest listing to sourcing requests, order tracking, and status updates.
- **Voice-First Farmer Workflow**: Uses `expo-speech` and simulated voice-capture flows in `VoiceRegistrationScreen`, `AddHarvestScreen`, and `HelpScreen` so farmers can register, list harvests, and hear order instructions hands-free in Bengali or English.
- **Floating AI Assistant (`FloatingAiButton`)**: A role-aware AI assistant in the Buyer app that surfaces quick actions—creating a new produce request, tracking active deliveries, and reading store performance insights aloud.
- **AI Supplier Mix (`BuyerOrdersScreen`)**: Generates multi-farmer sourcing recommendations (`BUYER_FARMER_MATCHES`) balancing best match, lowest price, and nearest farmers based on requested quantity, quality grade, and budget.
- **AI-Assisted Engineering**: The frontend was built with the help of **Antigravity**, following the Expo/React Native monorepo conventions in [AGENTS.md](file:///home/madcoderme/Projects/farm2shop-ai/AGENTS.md).

---

## Supabase Authentication Setup

All three apps (`@krishi/farmer`, `@krishi/buyer`, `@krishi/rider`) share a single Supabase project with role-based profiles (`farmer`, `buyer`, `rider`) and isolated per-app session storage keys (`ankur-auth-farmer`, `ankur-auth-buyer`, `ankur-auth-rider`).

1. **Create the database schema**: Run [supabase/schema.sql](supabase/schema.sql) in your Supabase Dashboard SQL Editor to create `public.profiles`, Row Level Security policies, and the auto-profile sign-up trigger.
2. **Configure environment variables**: Copy [.env.example](.env.example) values (`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`) into each app's `.env.local` (`apps/farmer/.env.local`, `apps/buyer/.env.local`, `apps/rider/.env.local`) or set them in your deployment environment (e.g. Vercel).
3. **Email/Password Auth**: Ensure Email provider is enabled under **Authentication → Providers → Email** in Supabase.

---

## Commands

```bash
# Start individual apps
npm run farmer       # or npm run farmer:web
npm run buyer        # or npm run buyer:web
npm run rider        # or npm run rider:web

# Build all apps (used by vercel.json -> deploy/)
npm run build

# Lint & typecheck across all workspaces
npm run lint
npm run typecheck
```

### Environment Variables (Supabase & Mapbox)

Copy `.env.example` to `.env` (or configure in Vercel) to enable live persistence and Mapbox routing:

- `EXPO_PUBLIC_SUPABASE_URL` & `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (also accepts `EXPO_PUBLIC_SUPABASE_ANON_KEY` as fallback): Connects `orders`, `buyer_orders`, `rider_trips`, and `harvests` via [orderService.ts](file:///home/madcoderme/Projects/farm2shop-ai/packages/shared/src/services/orderService.ts) (auth left disabled for now; schema in [schema.sql](file:///home/madcoderme/Projects/farm2shop-ai/supabase/schema.sql)). Falls back to mock data when unset.
- `EXPO_PUBLIC_MAPBOX_TOKEN`: Enables Mapbox Directions API + Static Route Maps in [RouteMapCard.tsx](file:///home/madcoderme/Projects/farm2shop-ai/packages/shared/src/components/RouteMapCard.tsx) for Buyer delivery tracking and Rider trip routes. Falls back to the built-in route view when unset.
