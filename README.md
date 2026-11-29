# AI Coding Mentor

A chat app where learners get help with programming from a patient, friendly AI
mentor. The mentor explains concepts in simple language with real-life
analogies, gives hints before full solutions, and replies in English or a Roman
Urdu mix.

> **Status:** starter project. The chat UI works, but `/api/chat` returns a
> placeholder reply. It is not connected to an AI model yet.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) with TypeScript
- [Tailwind CSS](https://tailwindcss.com) for styling
- ESLint for linting

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000 to use the chat.

Other scripts:

| Command         | What it does                     |
| --------------- | -------------------------------- |
| `npm run build` | Build the app for production     |
| `npm start`     | Run the production build         |
| `npm run lint`  | Check the code with ESLint       |

## Project structure

```
.kiro/steering/          Mentor instructions (always included by Kiro)
  mentor-role.md         Role and tone
  teaching-style.md      Teaching style, code help rules, response format
  boundaries.md          Boundaries
src/app/
  page.tsx               Chat UI
  layout.tsx             Root layout and page metadata
  api/chat/route.ts      POST /api/chat: validates input, returns the reply
src/lib/types.ts         Shared ChatMessage type
```

## How the chat works

1. The learner types a message in `page.tsx`.
2. The page sends the full message history to `POST /api/chat` as
   `{ "messages": [{ "role": "user", "content": "..." }] }`.
3. The route validates the input and responds with `{ "reply": "..." }`, or
   `{ "error": "..." }` with status 400 for bad input.

## Next steps

- Connect `src/app/api/chat/route.ts` to an AI model, using the instructions in
  `.kiro/steering/` as the system prompt.
- Keep API keys in `.env.local` (already ignored by git), never in code.
- Stream replies so long answers appear as they are written.
- Render Markdown and code blocks in mentor replies.
- Add tests for the `/api/chat` input validation.
