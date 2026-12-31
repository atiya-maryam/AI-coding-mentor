# AI Coding Mentor

<p align="center">
  <a href="https://ai-coding-mentor-nine.vercel.app"><img alt="Live Demo" src="https://img.shields.io/badge/%E2%96%B6%20Live%20Demo-ai--coding--mentor--nine.vercel.app-ef6a1f?style=for-the-badge&labelColor=1f1c19"></a>
</p>

<p align="center">
  <strong><a href="https://ai-coding-mentor-nine.vercel.app">Open the live app →</a></strong><br>
  No sign-up needed: start as a guest and your progress stays in your browser.
</p>

A patient AI coding mentor that gives **hints before answers**. Learners fix real bugs in a sandboxed JavaScript lab, chat with a mentor in **English, Urdu or Roman Urdu**, and watch their progress build. **Pip**, an animated 3D robot, follows your work: it sits beside the line you are editing, thinks while the AI replies and celebrates when your tests pass.

![Landing page with Pip, the 3D mentor robot](docs/screenshots/landing.png)

## Features

- **AI mentor (Gemini).** Streaming replies, hint and solution modes, regenerate and stop, conversation memory, code snippets with preserved indentation, and explanations in English, Urdu script or Roman Urdu.
- **Practice lab.** A CodeMirror editor with a QuickJS sandbox that runs in the browser. Shows every test case, highlights the failing line, includes a console, offline hints in two languages and an optional AI hint for a failed case.
- **Pip, the context-aware companion.** A real-time 3D robot (React Three Fiber) that moves to where you work. It avoids covering text and controls, never blocks clicks, can be dragged, minimized or hidden, and respects reduced-motion settings.
- **Personal dashboard.** Streaks, a 12-week activity heatmap, weekly chart, progress rings, achievements, a daily challenge and weak-topic suggestions, all computed from your real activity.
- **Learning progress and chat history.** Per-exercise runs, best results and recent mistakes, plus your conversations.
- **Profiles.** Your own name and initials avatar across the app, editable in Settings. Guests are saved in the browser; accounts are saved in Supabase.
- **Accounts (optional).** Supabase email and password, Google and GitHub sign-in, password recovery and Row Level Security on every table.
- **Design.** A cream and orange theme with a dark mode, a collapsible sidebar and a fully responsive mobile layout.

| AI mentor | Practice lab |
| --- | --- |
| ![AI mentor chat with Pip near the input](docs/screenshots/ai-mentor.png) | ![Practice lab with passing tests](docs/screenshots/practice-lab.png) |
| **Dashboard** | **Learning progress (dark mode)** |
| ![Personal dashboard](docs/screenshots/dashboard.png) | ![Learning progress in dark mode](docs/screenshots/progress-dark.png) |

## Technology stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) App Router, React 19, TypeScript (strict) |
| Styling and motion | Tailwind CSS, CSS custom properties for themes, [Motion](https://motion.dev/) |
| 3D | [three.js](https://threejs.org/), [React Three Fiber](https://r3f.docs.pmnd.rs/), [drei](https://drei.docs.pmnd.rs/) |
| AI | Google Gemini via [`@google/genai`](https://www.npmjs.com/package/@google/genai), server-sent events streaming |
| Code sandbox | [QuickJS](https://github.com/justjake/quickjs-emscripten) WebAssembly in a Web Worker, [CodeMirror 6](https://codemirror.net/) |
| Accounts and data | [Supabase](https://supabase.com/) Auth and PostgreSQL with Row Level Security |
| Validation | [Zod](https://zod.dev/) |
| Testing | Node test runner, [Playwright](https://playwright.dev/), PGlite for migration and RLS tests |
| Hosting and CI | [Vercel](https://vercel.com/), GitHub Actions |

## Run it locally

Requires Node.js 24 LTS and npm.

```sh
git clone https://github.com/atiya-maryam/AI-coding-mentor.git
cd AI-coding-mentor
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The practice lab, dashboard and guest mode work without any keys.

### Enable AI chat

Copy the template, then add a key from [Google AI Studio](https://aistudio.google.com/apikey):

```sh
cp .env.example .env.local        # Windows PowerShell: Copy-Item .env.example .env.local -NoClobber
```

Set `GEMINI_API_KEY` in `.env.local` and restart the dev server. `GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`. The key stays on the server and is never sent to the browser. `.env*` files are git-ignored.

On Vercel, add `GEMINI_API_KEY` under **Project → Settings → Environment Variables** and redeploy.

### Enable accounts (optional)

1. Create a project at [supabase.com](https://supabase.com/).
2. Apply `supabase/migrations/20261225000000_phase2_init.sql` with `npx supabase db push`, or paste it into the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Both are public by design, and Row Level Security protects the data. Never use the `service_role` key here.
4. Under **Authentication → URL Configuration**, add `<your-site>/auth/callback` to the redirect URLs.
5. For Google and GitHub sign-in, enable each provider in Supabase with your OAuth client ID and secret.

Without these values the app runs in guest mode.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Public landing page with a live coding challenge |
| `/mentor` | AI mentor chat; `/mentor?tab=practice` opens the practice lab |
| `/dashboard` | Personal dashboard |
| `/progress` | Learning progress per exercise and topic |
| `/history` | Chat history |
| `/settings` | Profile, preferences, theme and Pip companion |
| `/login`, `/signup` | Accounts, or continue as a guest |

## Quality checks

```sh
npm run check                                   # ESLint, route types, TypeScript, unit tests, production build
npx playwright install --only-shell chromium
npm run test:e2e                                # browser tests against the production build
npm run verify:live                             # optional: live Gemini and Supabase checks (reads .env.local, never prints keys)
```

GitHub Actions runs `npm run check` and the browser tests on every pull request and push to `main`.

## How it works

- **Safe AI endpoint.** `app/api/chat/route.ts` validates the profile, message order and sizes with Zod and a byte limit, applies a per-process budget, and maps provider errors to safe messages. With `Accept: text/event-stream` it streams `delta` events, then `done` or `error`.
- **Context management.** Up to six recent question and answer pairs are sent. Older questions are summarized so context is not lost silently.
- **Sandbox.** Each test case runs in a fresh QuickJS context with a 4 MiB memory budget, a 256 KiB stack and a 200 ms deadline, inside a Web Worker with a backstop timer.
- **Data.** Guests use browser storage only. Accounts use owner-only Supabase tables. The two are never mixed.
- **Pip placement.** On every change of focus, caret, scroll or page, Pip measures the controls and lines of text on screen and picks the nearest free spot. If none fits, it docks in the sidebar.

The built-in chat budget is per server process. For a large public deployment, add per-user quotas, spending limits and monitoring.

## License

MIT, as declared by the original project.
