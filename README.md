# CampusPulse

**Many reports. One clear picture. Faster campus response.**

CampusPulse is an AI-powered campus incident intelligence platform that transforms scattered student complaints into organized, evidence-aware incidents that university responders can prioritize, verify, and track.

## Problem & Solution

Campus issues—such as Wi-Fi outages, broken classroom projectors, water cooler leaks, electrical faults, safety hazards, and cafeteria crowding—are often reported repeatedly across informal channels. Responders lose time reading duplicate messages without knowing the scale or priority of the underlying problem.

CampusPulse solves this with an evidence-preserving pipeline:

`MANY STUDENT REPORTS -> AI CLASSIFICATION -> DUPLICATE DETECTION -> ONE ORGANIZED INCIDENT -> HUMAN RESPONSE`

- **Original reports are never deleted.** Every submission is stored verbatim as corroborating evidence.
- **Conservative duplicate detection.** Only `open` and `investigating` incidents are compared by category, normalized location, and issue keywords/text. Uncertain matches are flagged as *possible duplicates* for human review instead of silently merging.
- **Human-in-the-loop accountability.** AI classification is advisory only. Safety reports are flagged for immediate human review, and only a human responder can mark an incident `resolved`.

## Features

- **Landing Page (`/`):** Product overview, 3-step workflow, primary/secondary CTAs, and transparent demo-mode disclosure.
- **Student Report Form (`/report`):** Fixed categories, campus building/location input, description, privacy warning against PII, Zod validation, loading/double-submit protection, unique report reference, and grouping feedback.
- **Command Center (`/dashboard`):** KPI cards (`open`, `investigating`, `resolved`, `reportsToday`), search, category/status/location filters, urgency-first and newest-first sorting, Demo Responder Mode toggle, and explicit `DEMO DATA` labels.
- **Incident Details (`/incidents/[id]`):** Summary, metadata, grouping score & explanation, preserved original reports with timestamps and AI confidence, timeline, and responder controls (`status`, `urgency`, `category`).

## Architecture & Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, Lucide React
- **Backend & Validation:** Next.js Route Handlers, Zod, server-side rate limiting, HMAC-signed Demo Responder session cookie
- **Database:** Supabase PostgreSQL (`incidents` + `reports` schema in `supabase/migrations/001_init_campuspulse.sql`, demo seed in `supabase/seed.sql`) with a clearly labeled local JSON/in-memory fallback (`demo_fallback`) when `SUPABASE_SERVICE_ROLE_KEY` or schema is not yet configured
- **AI Adapter:** Isolated server-side adapter (`src/lib/ai/dnotifier.ts`) with Zod output validation, deterministic safety/urgency rules, and clearly labeled deterministic fallback when DNotifier credentials/endpoint spec are absent

## Environment Variables

Copy `.env.example` to `.env.local` (never commit `.env.local` or secrets):

```env
DNOTIFIER_API_KEY=
DNOTIFIER_BASE_URL=
DNOTIFIER_MODEL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Optional server-only variable for demo responder passcode protection:
- `CAMPUSPULSE_RESPONDER_CODE=` (if unset, Demo Responder Mode can be toggled directly in the UI for hackathon demos).

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env.local` from `.env.example`.
3. In your Supabase SQL Editor, run:
   - `supabase/migrations/001_init_campuspulse.sql`
   - `supabase/seed.sql` (optional fictional demo data, labeled `DEMO DATA`)
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```

## 90-Second Demo Flow

1. Open `/` and explain how fragmented student reports overwhelm responders.
2. Go to `/report` and submit: Category `Internet & Wi-Fi`, Location `CS Block A`, Description `"Wi-Fi is not working in CS Block A."`
3. Submit a second differently worded report: Category `Internet & Wi-Fi`, Location `Computer Science Block A`, Description `"No internet connection in the computer science building."`
4. Observe that both reports are normalized to `CS Block A` and grouped conservatively into one incident with both original reports preserved.
5. Open `/dashboard` and `/incidents/[id]`, enable **Demo Responder Mode**, review the grouping explanation and evidence, and change status to `investigating` or `resolved`.

## Known Limitations

- **DNotifier Credentials / Endpoint Spec:** Without live `DNOTIFIER_API_KEY`, `DNOTIFIER_BASE_URL`, and `DNOTIFIER_MODEL` credentials, classification runs via the clearly labeled deterministic fallback (`classification_source: "fallback"`).
- **Supabase Service-Role Key & Schema:** Without `SUPABASE_SERVICE_ROLE_KEY` and applied SQL migrations, persistence runs in clearly labeled local `demo_fallback` mode.
- **Hackathon Responder Auth:** Uses a clearly marked Demo Responder Mode rather than university SSO.
- **Image Attachments:** Deferred from the MVP to avoid unconfigured storage buckets and PII moderation risks.
