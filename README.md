# AI Coding Mentor

A Next.js coding tutor with a JavaScript practice lab. Learners can work through a failing function, see exactly which cases fail, and request a hint before reading the solution.

## Try a challenge

Use Node.js 24 LTS with npm. If you downloaded a ZIP, extract it and open a terminal in the folder containing `package.json`. If you already have the repository, switch to the feature branch first.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and select **Practice lab**. No API key is needed to run the exercises.

1. Open **Conditions** and click **Run tests**. Compare `isEven(4)` with the expected value.
2. Choose **Get a hint**. The language button switches the hints between English and Roman Urdu.
3. Change the comparison to check for a remainder of zero. Run again to see all four cases pass.
4. Continue to **Loops** and **Strings**. The solved count survives a refresh in the same browser.

## Enable AI chat

Copy `.env.example` to `.env.local` in the project root. On Windows PowerShell, run the following command once, before entering a key.

```powershell
Copy-Item .env.example .env.local -NoClobber
```

Set `GEMINI_API_KEY` in the local file to a key from [Google AI Studio](https://aistudio.google.com/). Restart the server. The optional `GEMINI_MODEL` setting defaults to `gemini-3.5-flash-lite`. Keys stay on the server. Keep the local file out of source control.

Choose **Mentor**, then a programming language, level, goal and explanation language. The mentor can adapt to the message or respond in English, Urdu or Roman Urdu. **Paste code** preserves indentation. After the first answer, choose **Give me a hint** or **Show solution**.

In the lab, **Ask for an AI hint** sends the current function and one failed case or error to Gemini. Running tests and following the two built-in hints do not call Gemini. Review any code for private information before sending it. Provider usage may incur charges.

## Dashboard and guest mode

Open `/dashboard`. Without an account, choose **Continue as guest**. The dashboard shows your streak, weekly activity, skills progress, recently solved exercises, weak topics and a daily challenge. Every number comes from lab runs and mentor questions recorded in this browser; with no activity you see empty states. **Settings** stores a display name, default language, level, explanation language and theme (light, dark or system).

Mentor replies stream as they are written. **Stop** keeps the partial answer, and **Regenerate** replaces the last reply.

## Accounts and sync (optional)

Accounts use Supabase. Without the two values below, the app runs in guest mode only.

1. Create a project at [supabase.com](https://supabase.com/).
2. Apply `supabase/migrations/20261225000000_phase2_init.sql`: run `npx supabase link` then `npx supabase db push`, or paste the file into the SQL editor.
3. In `.env.local`, set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings > API). Both are public by design and Row Level Security protects the data. Never add the `service_role` or secret key.
4. Under Authentication > URL Configuration, set the Site URL (for example `http://localhost:3001`) and add `http://localhost:3001/auth/callback` to the redirect URLs, plus your production equivalent.
5. For Google and GitHub, enable each provider under Authentication > Providers. Create an OAuth app with each provider using the callback URL that Supabase shows, then paste its client ID and secret into Supabase.
6. Rebuild or restart the server. `NEXT_PUBLIC_*` values are included at build time.

### Live verification

With the dev server running on port 3001, run `npm run verify:live`. It reads `.env.local` and never prints keys. For each configured service it checks:

- Gemini: streamed English, Urdu-script and Roman Urdu replies, memory across turns, a repeated (regenerate) request, and stopping after the first chunk.
- Supabase: anonymous reads are blocked on all six tables (this also detects a missing migration). If `VERIFY_EMAIL` and `VERIFY_PASSWORD` are set for a confirmed test account, it also checks login, the signup profile trigger, saving an attempt, owner-only reads, rejection of forged rows, and the password recovery request.

Unconfigured services are reported as `SKIP`. Set `VERIFY_BASE_URL` to test another address.

Signed-in learners get chat history, attempts, mistakes, solved exercises and settings saved to their account. On first sign-in, exercises solved in guest mode are uploaded.

## How it works

| Area | Implementation |
| --- | --- |
| App | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, locally bundled fonts |
| AI endpoint | `app/api/chat/route.ts` calls the Google Gen AI SDK. The handler validates the profile, role order, message sizes and body size with a byte limit and Zod. |
| Context | Up to six recent pairs plus the new question, dropping older pairs when necessary to stay within 128 KiB. |
| Practice | CodeMirror editor and a Web Worker using QuickJS WebAssembly. Each case gets a fresh VM context, a 4 MiB VM memory budget, a 256 KiB stack limit and a 200 ms interruption deadline. A separate five-second timer terminates an unresponsive worker. |
| Storage | Guests: profile and up to 30 completed chat turns live in session storage for this tab. Local storage holds solved exercise IDs, run results (capped at 500), mistakes (200), chat timestamps and languages (no message text), settings and theme. Accounts: Supabase tables in `supabase/migrations`, owner-only through RLS. Editor drafts reset on a page reload. |
| Auth | `proxy.ts` refreshes the Supabase session and gates `/dashboard` and `/settings` behind sign-in or the guest cookie. `/auth/callback` exchanges email and OAuth codes. Redirect targets are restricted to same-site paths. |
| Streaming | With `Accept: text/event-stream`, `/api/chat` sends `data: {"delta"}` events and then `{"done"}` or `{"error"}`. Errors before the first token keep their HTTP status. Older turns that no longer fit are sent as a short summary. |

The exercise checks cover synchronous JavaScript functions with primitive return values. The cases are visible and run on the learner’s device. Scores are for personal practice. Other programming languages are supported in chat only.

The built-in chat budget is shared by one server process and allows 30 provider calls per minute. For a public multi-instance deployment, add authentication, shared per-user quotas, spending controls and monitoring. Cross-device accounts and long-term learner memory are outside this release.

## Verify the app

```sh
npm run check
npx playwright install --only-shell chromium
npm run test:e2e
```

`npm run check` runs ESLint, Next.js route type generation, TypeScript, Node tests and a production build. The Playwright suite starts that build on port 3217. It uses a real browser worker, mocks successful AI replies, and checks the unconfigured server response without using a paid key. Use `CHROMIUM_PATH` if an existing headless Chromium executable is available. The GitHub Actions workflow runs these checks on pull requests and pushes to `main`.

## Import the optional Git bundle

Use the bundle only if you already have a Git clone with upstream commit `5a9b66b`. The ZIP is sufficient for trying the app. Open PowerShell inside the existing clone with a clean working tree. The following commands assume the bundle is in Downloads.

```powershell
git fetch origin main
git bundle verify "$HOME\Downloads\AI-Coding-Mentor-v0.2.0.bundle"
git fetch "$HOME\Downloads\AI-Coding-Mentor-v0.2.0.bundle" refs/heads/feature/mentor-foundation
git switch -c feature/mentor-foundation FETCH_HEAD
```

These commands create a local branch. Review it before publishing any changes.

## License

MIT, as declared by the original project.
