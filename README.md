# Medroute

An AI-assisted doctor finder for Islamabad. A person describes a health problem in their own words, the app suggests which type of doctor to see and how urgent it is, and then lists doctors with their hospital, timings, and fees. Signed-in users can request an appointment.

**Status: closed test version. All doctors and hospitals are sample data.**
Medroute does not diagnose conditions and is not medical advice. In an emergency, call Rescue 1122 or go to the nearest emergency department.

## Features

- Symptom description to suggested specialty and urgency (not a diagnosis)
- Emergency detection that runs before any AI model
- Doctor directory with specialty, area, and fee filters, and sorting
- Doctor detail page with hospital, address, timings, fee, and map link
- Accounts: signup, login, password reset
- Appointment requests with 30-minute slots, double-booking protection, and cancellation
- Privacy notice and consent notices

## Stack

Next.js 16 (App Router, TypeScript, Tailwind), Supabase (Postgres, Auth, row-level security), Vercel (hosting), Groq (LLM for development), Upstash Redis (rate limiting), Zod (validating model output).

## How the safety layers work

1. **Rules first.** `src/lib/emergency.ts` checks the text for red flags using exact phrases and proximity rules, in English, Roman Urdu, and Urdu script. A match returns the emergency message and no model is called. These rules are never rate limited.
2. **The model second.** `src/lib/triage.ts` asks the model for a specialty, an urgency, and a red-flag boolean. The reply is validated against a fixed list of specialties with Zod. If the model reports a red flag, the user sees the emergency screen.
3. **Safe fallback.** If the model fails or returns invalid output, the user gets a cautious general suggestion plus the emergency advice, and the page says the automatic check was not available.

`src/lib/pipeline.ts` combines the layers, and both the API route and the evaluation script use it, so tests run the same code as production.

## Data model

`specialties`, `hospitals`, `doctors`, and `practice_locations` (one doctor at one hospital, with fee and schedule). Accounts add `profiles` and `appointments`. Row-level security is on for every table. Appointments are created only through the `request_appointment` database function, which validates the slot. `taken_slots` returns booked times without exposing patient data.

## Local setup

Requirements: Node.js 20 or newer, a Supabase project, and the accounts listed in the environment variables below.

```
npm install
npm run dev
```

Create `.env.local` with these names (values are secrets and must never be committed):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
GROQ_API_KEY=
GROQ_MODEL=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

Database: run the files in `db/` in order in the Supabase SQL Editor.

## Evaluation

```
npx tsx scripts/test-emergency.ts
npx tsx --env-file=.env.local scripts/eval-triage.ts
npx tsx --env-file=.env.local scripts/eval-triage.ts eval/holdout2.json
```

`eval/cases.json` is the development set. A holdout set is used once and then retired. See `docs/known-limitations.md` for the measured results and their limits.

## Deployment

Hosted on Vercel from the `main` branch. The environment variables above must also be set in the Vercel project settings.

## Project layout

```
src/app          pages and API route (triage, doctors, book, appointments, account, auth)
src/lib          emergency rules, triage, pipeline, slots, Supabase clients
src/proxy.ts     refreshes the login session
db/              SQL files
eval/            test cases
scripts/         evaluation scripts
docs/            known limitations
```