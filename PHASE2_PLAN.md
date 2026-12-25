# Phase 2 plan: personalized learning platform

## Goals

Turn the single-page mentor and practice lab into a learning platform with accounts, saved progress, a dashboard and a streaming mentor. Everything must keep working with no credentials, through guest mode.

## Constraints

- The existing practice lab, chat, hint and solution flows, and their tests stay as they are. `/` keeps the current workspace.
- Strict TypeScript, ESLint with zero warnings, existing unit and e2e tests unchanged.
- Secrets stay on the server. Only the Supabase URL and publishable (anon) key reach the browser, which is how Supabase is designed; Row Level Security protects the data.
- `.env.local` is never created or overwritten by tooling.
- The dashboard shows only numbers derived from recorded activity. Empty states replace missing data.
- Next.js 16 conventions: `proxy.ts` replaces `middleware.ts`.

## Architecture

| Area | Design |
| --- | --- |
| Supabase config | `lib/supabase/config.ts` reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Returns `null` when absent, so every auth feature degrades to guest mode. |
| Clients | `@supabase/ssr`: browser client for auth forms and data, server client for the OAuth/email callback and `proxy.ts`. |
| Route protection | `proxy.ts` refreshes the Supabase session cookie and gates `/dashboard` and `/settings`. Access needs a signed-in user or the `mentor_guest` cookie set by **Continue as guest**. Others go to `/login?next=…`. Redirect targets are sanitized against open redirects. |
| Auth pages | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback` (PKCE code exchange for email links and Google/GitHub OAuth). |
| Data | A `LearningStore` interface with two implementations: `LocalStore` (guest, `localStorage`) and `SupabaseStore` (signed in). Both record exercise attempts, mistakes, solved exercises, chat activity and profile settings. Signed-in users also get persistent chat history. |
| Database | `supabase/migrations/20261225000000_phase2_init.sql`: `profiles`, `chat_sessions`, `chat_messages`, `exercise_attempts`, `learning_progress`, `mistakes`. RLS on every table, owner-only policies, a trigger that creates a profile on signup. Verified in tests with PGlite (Postgres in WebAssembly) and a stub `auth` schema. |
| Stats | `lib/stats.ts` pure functions: streak, weekly activity, topic progress, weak topics, recommendations, recently solved, daily challenge, continue learning. Unit tested. |
| Dashboard | `/dashboard` with a responsive sidebar (drawer on mobile), welcome, continue learning, daily challenge, streak, weekly chart, skills progress, recently solved, weak topics. Skeletons while loading, empty states without data. |
| Settings | `/settings`: display name, default language, level, explanation language, theme. Account section with sign out, or sign-in prompt for guests. |
| Theme | CSS variables with `data-theme` on `<html>`, set before paint by an inline script. Light, dark and system. |
| AI mentor | `/api/chat` keeps the JSON contract. When the client sends `Accept: text/event-stream`, it streams SSE events (`delta`, `done`, `error`). Errors before the first token keep the existing status codes. The client adds stop (keeps partial text) and regenerate. Older turns that no longer fit are summarized into a bounded `summary` field so context is not silently lost. |

## Verification

- `npm run check` (lint, typegen, tsc, unit tests, build).
- `npm run test:e2e` with new specs for guest gating, dashboard empty and populated states, theme persistence, streaming, stop and regenerate.
- `/api/chat` checked with PowerShell 5 commands (`Invoke-WebRequest` in `try/catch`, since `-SkipHttpErrorCheck` is PowerShell 7 only).
- Dev server on a free port with a manual smoke test.

## External setup (needs your credentials)

Listed in README under **Accounts and sync**: create a Supabase project, apply the migration, add the two public env values, configure redirect URLs, and enable Google and GitHub providers.
