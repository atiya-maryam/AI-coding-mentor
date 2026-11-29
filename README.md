# AI Coding Mentor 🧑‍🏫💻

An AI-powered programming mentor web application built with **Next.js**, **React**, **Tailwind CSS**, and **Google Gemini API**. 

Unlike conventional chatbots that simply dump the final answer or code, the **AI Coding Mentor** acts as a genuine pair programmer and teacher. It provides patient, encouraging, step-by-step guidance, real-world analogies, hints before solutions, and small practice challenges to help learners build genuine understanding and confidence.

---

## 🌟 Key Features

1. **Personalized Learner Onboarding (First Screen)**
   - **Language Selection**: Choose from Python, JavaScript, TypeScript, C++, Java, Go, Rust, HTML/CSS, SQL, or custom languages.
   - **Skill Level**: Tailored for *Beginner*, *Intermediate*, or *Advanced* learners.
   - **Learning Goal**: Focused modes for *Learn a Concept*, *Debug Code*, *Build a Project*, or *Interview Prep*.

2. **Interactive Mentor Chat Interface**
   - **Dedicated Code Input**: A toggleable "Paste Code" drawer to share code snippets cleanly alongside questions.
   - **Structured Explanations**: Mentor responses follow a 5-step pedagogy:
     1. Short explanation (2-3 lines with analogies)
     2. Code example
     3. Line-by-line breakdown
     4. A small practice task
     5. A "next step" suggestion
   - **Code Review**: When you share broken or buggy code, the mentor highlights what is working well, explains *why* the bug happened, provides the fix with comments, and details what changed.
   - **Quick Prompts**: Context-aware suggested prompts to help learners get started immediately.
   - **Profile Switcher**: Switch language, skill level, or goal anytime with a single click.

3. **Workspace Rules (Always On)**
   Configured in `.agent/rules/` for consistency across all agent pair-programming interactions:
   - [`.agent/rules/mentor-role.md`](.agent/rules/mentor-role.md): Role & Tone guidelines.
   - [`.agent/rules/teaching-style.md`](.agent/rules/teaching-style.md): Learner Context, Teaching Style, Code Help Rules, Response Format, and Best Practices.
   - [`.agent/rules/boundaries.md`](.agent/rules/boundaries.md): Pedagogical boundaries and ethics.

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18.17+ or v20+)
- npm / pnpm / yarn
- A Google Gemini API Key from [Google AI Studio](https://aistudio.google.com/)

### 2. Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/atiyamaryam/AI-coding-mentor.git
cd AI-coding-mentor
npm install
```

### 3. Environment Configuration

Create a local environment file `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Add your Gemini API key in `.env.local`:

```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

> **Security Note:** `.env.local` is listed in `.gitignore` and must **never** be committed to version control.

### 4. Running the Development Server

Start the local Next.js server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```text
ai-coding-mentor/
├── .agent/
│   └── rules/
│       ├── mentor-role.md          # Mentor role and encouraging tone
│       ├── teaching-style.md       # Teaching style, code review & response format
│       └── boundaries.md           # Mentor boundaries & scope
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts            # Gemini API route applying mentor system prompt
│   ├── globals.css                 # Tailwind CSS & global styles
│   ├── layout.tsx                  # Root layout
│   └── page.tsx                    # Main page managing Onboarding vs Chat views
├── components/
│   ├── ChatInterface.tsx           # Full chat UI with code paste & prompt suggestions
│   ├── ChatMessage.tsx             # Markdown renderer with code copy & formatting
│   └── LearnerSetup.tsx            # Initial screen to pick language, level & goal
├── lib/
│   ├── mentor-prompt.ts            # System prompt builder encoding mentor rules
│   └── types.ts                    # TypeScript types for profile & messages
├── .env.example                    # Template for environment variables
├── .gitignore                      # Git ignore rules (node_modules, .env.local, .next)
├── package.json                    # Project dependencies and scripts
├── tailwind.config.ts              # Tailwind CSS configuration
├── tsconfig.json                   # TypeScript configuration
└── README.md                       # Documentation
```

---

## 🎯 Mentor Rules & Pedagogy

- **Role**: AI Coding Mentor teaching beginners and intermediates with patience, clarity, and encouragement.
- **Teaching Style**: Simple language, real-life analogies, small steps, guiding questions, and hints first. Supports English and Roman Urdu.
- **Code Help**: Celebrates what works, pinpoints bugs with reasons, provides clean commented fixes, and explains changes.
- **Boundaries**: Guides the learner to solve problems rather than completing full homework assignments without explanation.

---

## 📄 License
MIT License. Feel free to use and adapt for learning!
