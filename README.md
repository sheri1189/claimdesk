# ClaimDesk Mobile — Milestone 1

An AI-powered cargo claims tool for freight forwarders. This is the React Native (Expo) app.
Milestone 1 covers:

- **Auth**: email + password sign up and sign in (Supabase Auth). The session stays signed in.
- **Company workspace**: onboarding creates an organization. Every case is scoped to it with Row Level Security.
- **Claim Deadline & Liability Calculator**:
  - Covers Montreal 1999 (air), CMR (road), Hague-Visby (sea) and BIFA STC 2021.
  - Shows the notice deadline, the time bar and the carrier liability limit, in SDR and in your currency.
  - Every rule shows its source.
- **Claim cases**:
  - Create, list, view, change status, track claimed and recovered amounts, and delete (admins only).
  - Deadline countdown badges.
- **Saved calculations**, stored per workspace.
- **Rules engine**:
  - Pure TypeScript in `src/rules/`, with 17 unit tests.
  - It has no React dependency, so it can be reused in the Next.js web app later.

**UI:**
- Dark and light theme, switchable in Settings (Light / Dark / System).
- Ionicons and MaterialCommunityIcons throughout.
- Password show/hide toggle.
- Overview dashboard with charts: donut (status), pie (mode), bar (deadline pipeline), area (claimed vs recovered), ring gauge (recovery rate).
- Photo evidence on each case, from the camera or the gallery.

Stack: Expo SDK 58, React Native 0.88, Expo Router, TypeScript and Supabase (`@supabase/supabase-js`).

---

## 1. Supabase setup (once)

1. Create a project at https://supabase.com → **New project**. Pick a region close to your users, e.g. London (eu-west-2).
2. In the project, open **SQL Editor → New query**. Run **two** files, in this order:
   - `supabase/schema.sql`: tables, RLS, triggers and functions.
   - `supabase/002_evidence.sql`: the photo evidence table, plus a private storage bucket `case-evidence` and its policies.
   - `supabase/003_workflow.sql`: activity timeline, letters, the payments ledger, follow-ups, the evidence checklist and team invites. It is safe to run more than once.

   For each file:
   - Paste the whole of `supabase/schema.sql` and click **Run**. You should see "Success".
   - This creates the tables `organizations`, `profiles`, `organization_members`, `cases` and `calculations`.
   - It also adds the RLS policies, the sign-up trigger and the `create_organization` function.
3. Go to **Authentication → Sign In / Providers → Email**. Make sure Email is **enabled**.
   - For development, turn **"Confirm email" OFF** so you can sign in immediately.
   - Turn it back ON before going live. If you leave it ON now, confirm the email from the inbox first, then sign in.
4. Open **Project Settings → API** (or the **Connect** button) and copy the **Project URL** and the **anon / publishable key**.
   - Never put the `service_role` / secret key in the app.

## 2. Run the app

```bash
cp .env.example .env          # then paste your URL and anon key into .env
npm install
npx expo start -c             # -c clears the cache so .env is picked up
```

- **Phone**: install **Expo Go** (Android or iOS) and scan the QR code. Phone and laptop must be on the same Wi-Fi. If it can't connect, use `npx expo start --tunnel`.
- **Android emulator**: press `a`. **iOS simulator** (Mac only): press `i`.

If Expo Go says the SDK version isn't supported, update Expo Go from the store. Or build a dev client with `npx expo run:android` (needs Android Studio).

## 3. Useful commands

```bash
npm test             # rules engine unit tests (vitest)
npm run typecheck    # TypeScript check
npx expo-doctor      # checks dependency versions
npx expo install --fix   # aligns package versions with the Expo SDK
```

## 4. Quick test flow

1. Sign up → create a workspace (e.g. "Test Freight Ltd", UK, GBP).
2. **Settings** → enter an SDR rate (GBP per 1 SDR, from imf.org) → Save.
3. **Calculator** → Air, Damage → received date = today, weight = 100 kg.
   - Notice = 14 days from the received date.
   - Time bar = 2 years from the received date.
   - Limit = 2,600 SDR (26 SDR × 100 kg), converted at your rate.
4. **Cases** → **+ New case** → fill in the details → Create. Then change the status and add amounts.

## 5. Project structure

```
src/
  app/                    Expo Router screens (file = route)
    _layout.tsx           Auth gate: signed-out → sign-in, no company → onboarding
    (auth)/sign-in.tsx, sign-up.tsx
    onboarding.tsx
    (tabs)/index.tsx      Cases list
    (tabs)/calculator.tsx
    (tabs)/settings.tsx
    case/new.tsx, case/[id].tsx
  components/             UI kit, claim inputs, result view
  lib/                    supabase client, auth context, data access, types
  rules/                  pure TS rules engine + tests (shareable with web)
supabase/schema.sql       database, RLS, trigger, RPC
```

## 6. Rules and sources (verify before relying on them)

| Regime | Notice | Time bar | Limit |
|---|---|---|---|
| Montreal 1999 (air) | Damage: 14 days from receipt. Delay: 21 days | 2 years | 26 SDR/kg (from 28 Dec 2024) |
| CMR (road) | Apparent: at delivery. Not apparent: 7 days excluding Sundays and public holidays. Delay: 21 days | 1 year (3 years for wilful misconduct) | 8.33 SDR/kg gross |
| Hague-Visby (sea) | At removal if apparent. Not apparent: 3 days | 1 year | Higher of 666.67 SDR/package or 2 SDR/kg |
| BIFA STC 2021 | 14 days from awareness | 9 months from the event | Lesser of: goods value, 2 SDR/kg, or 75,000 SDR per transaction |

The app does not deduct public holidays for CMR (it warns the user). BIFA terms are contract terms: check your own STC copy. This is decision support, not legal advice.

## 7. Next (web)

The Next.js app will use the **same Supabase project**. Point it at the same URL and anon key, and copy or move `src/rules/` into a shared package.

## Milestone 2 – Case management
- Photos can be added while creating a case. The case is saved first, then the photos upload; if a photo fails, the case is kept.
- Edit a case (pencil icon). Saving recalculates the deadlines and limits.
- Activity timeline: status changes, photos, letters and payments are logged automatically, and you can add notes.
- Evidence checklist per regime and claim type, with progress.
- Local deadline reminders at 9:00 for notice deadlines, time bars and follow-ups. They can be turned off in Settings.

## Milestone 3 – Claim workflow
- Letter drafts: notice of claim, formal claim, follow-up and time-bar extension. You can edit them, copy them, share them, export them as PDF and save them to the case.
- Follow-up dates (+3, +7 or +14 days, or a custom date). They show on the Overview and the case list.
- Recovery ledger: record payments per case; the recovered amount updates automatically. There is also a ledger screen for the whole workspace.
- Team: invite people by email as Member or Admin, cancel invites and remove members. An invited user signs up with that email and taps **Join** on the welcome screen.

## Milestone 4 – Intake and claim pack
- **Create from email** (Overview → From email): paste a damage report; the form is pre-filled for you to check. It works offline with simple matching. If you deploy `supabase/functions/claim-intake` (see `docs/RELEASE.md`) it uses AI instead. Fields that are not in the text stay empty.
- **Claim pack (PDF)** on every case: shipment, deadlines and limit, document checklist, photos, letters and timeline in one file to send to the carrier or insurer.

## Milestone 5 – Chasing and reporting
- **Suggested next step** on each case (notice, formal claim, chaser, time-bar extension) with a one-tap letter draft and reminder. A practical rhythm, not a legal rule.
- **Carrier scorecard**: recovery rate, rejections and average days to recover per carrier, from your own cases.
- **Export cases (CSV)** from Settings.

## Milestone 6 – Hardening and release
- Delete case is shown only to owners and admins (the database enforces it too).
- New-case form autosaves a draft while you type.
- `eas.json`, `docs/RELEASE.md` (APK, store checklist) and `docs/PRIVACY_TEMPLATE.md`.

Notes:
- Letters are drafts, not legal advice. Always check them before sending.
- Reminders are local notifications. They work in Expo Go and in builds; push notifications from a server are not included.
