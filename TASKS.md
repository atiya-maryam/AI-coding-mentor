# Phase 2 tasks

Status: `[x]` done, `[ ]` open, `[~]` needs external credentials to verify end to end.

## Foundation
- [x] Add `@supabase/supabase-js`, `@supabase/ssr`; `@electric-sql/pglite` for migration tests
- [x] Supabase config helper with guest fallback
- [x] Safe redirect helper
- [x] `.env.example` entries (no real values)

## Database
- [x] Versioned migration with tables, indexes, RLS policies and signup trigger
- [x] PGlite test: migration applies, owners see only their rows, anonymous users see nothing

## Authentication
- [x] `proxy.ts`: session refresh and route gating
- [x] Login, signup, forgot password, reset password pages
- [x] `/auth/callback` code exchange
- [x] Guest mode cookie and sign out
- [~] Google and GitHub OAuth (code done; needs provider credentials)
- [~] Email signup, login and password recovery against a live Supabase project (code done; needs project keys)
- [~] Account sync (`SupabaseStore`) against a live project (schema and RLS tested in PGlite)

## Data and stats
- [x] `LearningStore` interface, local and Supabase implementations
- [x] Record attempts and mistakes from the practice lab
- [x] Record chat activity; persist chat history for signed-in users
- [x] Stats functions with unit tests

## Dashboard and settings
- [x] App shell with responsive sidebar
- [x] Welcome, continue learning, daily challenge, streak, weekly chart, skills progress, recently solved, weak topics
- [x] Skeletons and empty states
- [x] Settings page and theme (light, dark, system)

## AI mentor
- [x] Verify `/api/chat` with PowerShell 5 commands
- [x] SSE streaming with error mapping and truncation
- [x] Stop keeps partial reply; regenerate replaces last reply
- [x] Summary of dropped turns
- [x] Unit tests for streaming handler and stream parser

## Integration (Phase 2b)
- [x] Git: attached to `atiya-maryam/AI-coding-mentor` history on `feature/mentor-upgrade`
- [x] `.env.local` prepared from the template (no values; git-ignored)
- [x] `npm run verify:live` script for Gemini and Supabase checks without printing keys
- [ ] Supabase project keys in `.env.local` (needs owner)
- [ ] Apply migration to the target project (needs `npx supabase login` + project ref, or SQL editor)
- [ ] Redirect URLs and Google/GitHub OAuth apps (needs owner in Supabase and provider consoles)
- [ ] Gemini key in `.env.local`; run `npm run verify:live` for live streaming, memory, stop and the three languages

## Quality
- [x] New e2e specs
- [x] `npm run check` and `npm run test:e2e` pass
- [x] README updated
- [x] Dev server verified

## UI redesign (feature/ui-redesign, not pushed)
- [x] Design system, light/dark themes, Nova mascot with mood reactions
- [x] Landing and onboarding with typing demo
- [x] Chat: history sidebar, highlighted code, copy confirmation, thinking indicator
- [x] IDE lab: resizable panes, console, error line highlight, success burst
- [x] Dashboard: counters, rings, heatmap, achievements, collapsible sidebar
- [x] Split-screen auth with floating labels and validation
- [ ] Owner review of screenshots before push
