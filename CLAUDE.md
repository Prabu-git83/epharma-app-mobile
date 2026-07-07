# ePharma App — Mobile (epharma-app-mobile)

Grace Pharma Co. full-stack pharma delivery mobile application (iOS + Android).
Companion repo: `Prabu-git83/epharma-app-web`

---

## Project Overview

A BlinkRx-style pharma delivery platform targeting US, India, UK, UAE
(Dubai, Bahrain, Abu Dhabi), Singapore, and Malaysia. Solo developer
project built with Expo (React Native) and TypeScript.

**GitHub:** https://github.com/Prabu-git83/epharma-app-mobile  
**Backend API:** https://epharma.vercel.app/api (Next.js API routes)  
**Supabase project:** (set EXPO_PUBLIC_SUPABASE_URL in .env)

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Expo SDK 56 + Expo Router (file-based) |
| Language | TypeScript (strict) |
| Styling | NativeWind (Tailwind for React Native) |
| Database | Supabase (direct client with RLS) |
| Auth | Supabase Auth — email OTP, token in SecureStore |
| Storage | Supabase Storage (prescription image uploads) |
| Push notifications | Expo Push Notifications |
| Payments | Stripe — deferred to Stage 9 |
| Builds | EAS Build (free tier) |
| CI | GitHub Actions |

---

## Repository Structure

```
epharma-app-mobile/
├── app/
│   ├── _layout.tsx              ← root layout, session check
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   └── register.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx          ← tab bar config
│   │   ├── index.tsx            ← catalog home
│   │   ├── orders.tsx
│   │   ├── prescriptions.tsx
│   │   └── profile.tsx
│   ├── drug/
│   │   └── [id].tsx
│   ├── cart.tsx
│   ├── checkout.tsx
│   ├── orders/
│   │   └── [id].tsx             ← order detail + tracking
│   ├── prescriptions/
│   │   └── upload.tsx
│   └── admin/
│       ├── _layout.tsx          ← role gate (pharmacist | admin only)
│       ├── index.tsx            ← dashboard
│       ├── orders.tsx
│       └── prescriptions.tsx
├── components/
│   ├── ui/                      ← shared primitives (Button, Card, Badge…)
│   ├── catalog/
│   ├── cart/
│   ├── orders/
│   ├── prescriptions/
│   └── admin/
├── lib/
│   ├── supabase/
│   │   └── client.ts            ← Supabase client with SecureStore session
│   ├── types/                   ← TypeScript interfaces (mirrors web types)
│   ├── utils/                   ← formatters, validators, currency
│   ├── constants/               ← regions, drug schedules, config
│   └── api/                     ← typed fetch wrappers to /api routes
├── hooks/
│   ├── useSession.ts
│   ├── useCart.ts
│   └── useRegion.ts
├── CLAUDE.md
├── .env                         ← never commit
├── .env.example                 ← commit this
├── app.json
├── eas.json
└── package.json
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in values.

```bash
# Supabase
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=

# Backend API (Next.js)
EXPO_PUBLIC_API_URL=https://epharma.vercel.app

# Expo
EXPO_PUBLIC_APP_ENV=development
```

---

## Dev Commands

```bash
npx expo start           # start Expo dev server (scan QR with Expo Go)
npx expo start --ios     # iOS simulator (Mac only)
npx expo start --android # Android emulator
npm run typecheck        # tsc --noEmit
npm run lint             # eslint

# EAS builds (cloud)
eas build --profile development --platform android
eas build --profile production --platform all
```

---

## Auth Flow

Email → Supabase sends OTP → user enters 6-digit code → JWT issued →
stored in `expo-secure-store` via custom Supabase storage adapter.

Route protection handled in `app/_layout.tsx`:
- Check session on mount
- Redirect unauthenticated users to `/(auth)/login`
- Admin routes in `app/admin/_layout.tsx` check `profiles.role`

---

## API Calls

Direct Supabase client (RLS-protected) for:
- Drug catalog reads
- Cart CRUD
- Profile reads/writes
- Notification reads
- Order reads

Next.js API routes (`EXPO_PUBLIC_API_URL/api/...`) for:
- Order creation (`POST /api/orders`)
- Push notification registration

Prescription image upload goes **directly to Supabase Storage** (private
`prescriptions` bucket, per-user folder enforced by RLS) — not through the
API — so it works before the web API is deployed (Stage 10).

Typed fetch wrappers in `lib/api/` — never call `fetch` directly in components.

---

## Multi-Region Rules

Region set on user profile at signup. Drives:
- Currency display
- Tax rate + label
- RTL layout: `I18nManager.forceRTL(region.rtl)` on app init for AE/BH/AD
- Drug availability and Rx requirement via `drug_region_rules`

---

## Push Notifications

1. Register device token on login: `Notifications.getExpoPushTokenAsync()`
2. Save token to `profiles.expo_push_token`
3. Server sends via Expo Push API from Next.js API routes
4. Handle notification tap: deep-link to relevant order/prescription

---

## Stage Plan

| Stage | Description | Status |
|---|---|---|
| Stage 0 | Repo scaffold, Supabase client, CI, env setup | ✅ In Progress |
| Stage 1 | Auth — email OTP, SecureStore session, protected routes, profile + region | ⏳ |
| Stage 2 | Drug catalog — browse, search, filter, detail + region-aware pricing | ⏳ |
| Stage 3 | Prescription upload — image picker, upload, status tracking | ⏳ |
| Stage 4 | Cart & Checkout — cart CRUD, Rx validation, COD order, confirm | ⏳ |
| Stage 5 | Order tracking — status timeline, push notifications | ⏳ |
| Stage 6 | Admin dashboard — orders, Rx queue (mobile view) | ⏳ |
| Stage 7 | Multi-region — currency, RTL, tax, regulatory labels | ⏳ |
| Stage 8 | Polish — error boundaries, empty states, a11y, loading states | ⏳ |
| Stage 9 | Stripe payments — stripe-react-native, Payment Sheet | ⏳ |
| Stage 10 | EAS production builds, OTA updates, app store submission prep | ⏳ |

---

## Coding Conventions

- TypeScript strict mode — no `any`
- No comments unless the WHY is non-obvious
- NativeWind for all styling — no StyleSheet unless platform-specific
- `Platform.OS` checks only when truly necessary
- Named exports only for components
- Hooks in `hooks/` — one hook per concern
- Never call `fetch` directly — always use typed wrappers in `lib/api/`
