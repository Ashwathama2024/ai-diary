<p align="center">
  <img src="https://d2xsxph8kpxj0f.cloudfront.net/310519663046146257/CaJpvCRbpVkErt7cQPyLjT/icon-JfRfV9LmtXHhWRv2FvkNPt.png" width="100" alt="AI Diary" />
</p>

<h1 align="center">AI Diary</h1>

<p align="center">
  <b>Your personal diary that thinks with you.</b><br/>
  Notes. Tasks. Subtasks. An AI assistant that actually knows what you wrote yesterday.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-0.81-61DAFB?logo=react" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?logo=expo" alt="Expo" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/OpenAI-GPT--5-412991?logo=openai" alt="OpenAI" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="MIT License" />
</p>

---

## Why AI Diary?

Most note apps store your words. AI Diary **understands** them.

| Problem | How AI Diary solves it |
|---------|----------------------|
| You forget what you wrote last week | Ask the AI: *"Summarize my recent notes"* |
| You never check your task list | AI gives you a **morning briefing** with today's tasks, deadlines & overdue items |
| Creating tasks is tedious | Say *"Add task: Buy groceries, high priority"* in chat. Done. |
| Complex tasks feel overwhelming | AI **breaks tasks into subtasks** with one tap |
| Too many apps for notes + tasks | One app. Notes, tasks, subtasks, folders, AI. All offline. |
| Every app looks the same | 8 accent colors, 4 font families, light/dark/auto, per-note styling |

---

## What Can It Do?

### Write & Organize
- **Rich notes** with custom fonts, colors, and text styles
- **Tasks** with 3 priority levels (High / Medium / Low) and due dates
- **Subtasks** to break any task into smaller steps
- **8 categories** — Work, Personal, Ideas, Health, Finance, Learning, Creative, Archive
- **Subfolders** inside each category for deep organization
- **Search, filter, sort** everything instantly

### Talk to Your AI
The AI assistant lives inside the app and has **real-time access to your notes and tasks**. It's not a generic chatbot — it knows your data.

- *"What's my plan for today?"* — get a personalized daily briefing
- *"Summarize my work notes"* — instant overview
- *"Show my high priority tasks"* — filtered view with tap-to-open
- *"Note this: Meeting with client at 3pm"* — creates a note without leaving chat
- *"Add task: Submit report by Friday"* — creates a task with due date
- *"Do I have anything overdue?"* — checks your deadlines

### AI Inside Editors
Not just chat. The AI is also embedded in your **note editor** and **task editor**:

- **Notes**: Rewrite, expand, summarize, fix grammar, change tone — all from a floating AI button
- **Tasks**: Break into subtasks, set priority, add description, estimate time, suggest category — all with one tap

### Make It Yours
- **Themes**: Light, Dark, or Auto (follows system)
- **8 accent colors**: Violet, Pink, Sky, Emerald, Orange, Gold, Rose, Cyan
- **Fonts**: Default, Serif, Monospace, Handwriting
- **Font size slider** for accessibility
- **Per-note styling**: different colors and fonts for each note

---

## Quick Start (5 Minutes)

### Step 1: Install

```bash
git clone https://github.com/<your-username>/ai-diary.git
cd ai-diary
pnpm install
```

> **Need pnpm?** Run `npm install -g pnpm` first.

### Step 2: Run

```bash
pnpm dev
```

This starts the backend + Expo Metro bundler. Open [http://localhost:8081](http://localhost:8081) in your browser, or scan the QR code with Expo Go on your phone.

### Step 3: Set Up AI (Optional but Recommended)

The app works fully offline for notes and tasks. To enable the AI features, you need an OpenAI API key.

<details>
<summary><b>How to get your OpenAI API key (free tier available)</b></summary>

1. Go to [platform.openai.com](https://platform.openai.com/)
2. Sign up or log in
3. Click your profile icon (top-right) > **API keys**
4. Click **"Create new secret key"**
5. Give it a name (e.g., "AI Diary") and click **Create**
6. **Copy the key** — it starts with `sk-...`
7. You get free credits on signup. After that, usage is pay-as-you-go (the app uses `gpt-5-nano` which costs fractions of a cent per message)

</details>

**Now paste it in the app:**

1. Open AI Diary
2. Tap the **Settings** tab (gear icon)
3. Find **"OpenAI API Key"** field
4. Paste your key and tap Save
5. Go to the **AI Chat** tab — you're ready!

---

## How to Use

### Home Screen
Your dashboard. See total notes, total tasks, completion rate at a glance. Quick access to recent notes and pending tasks.

### Notes Tab
Browse all notes by category. Tap the **+** button to create a new note. Tap any note to read or edit it. Use the search bar and sort/filter options at the top.

**In the note editor:** Write your content, pick a category, choose a subfolder (optional), and style your text. Tap the **AI button** (bottom-right sparkle icon) for AI-powered rewriting, expansion, or summarization.

### Tasks Tab
See all pending tasks organized by category. Tap **+** to create a new task with priority, due date, and category. Tap any task to view its details — then tap **Edit** to modify.

**In the task editor:** Tap the **AI button** for smart commands like "Break into subtasks" or "Suggest priority". The AI reads your task title and description to give relevant suggestions.

### AI Chat Tab
Your personal AI assistant. Start with the **"Get Today's Briefing"** button or pick a quick action chip. Type anything — ask questions about your data, create notes/tasks by describing them, or get summaries.

**Quick actions available:**
- Today's Plan
- Morning Brief
- Quick Note
- Add Task
- Summarize
- By Category
- High Priority
- Overdue

---

## Build for Android

```bash
# Install EAS CLI (one-time)
npm install -g eas-cli

# Build APK for testing
npx eas build --platform android --profile preview

# Build AAB for Google Play Store
npx eas build --platform android --profile production
```

The build runs on Expo's cloud servers — no Android Studio needed.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React Native 0.81 + Expo SDK 54 |
| **Language** | TypeScript 5.9 (strict) |
| **Routing** | Expo Router 6 (file-based) |
| **Styling** | NativeWind 4 (Tailwind CSS for React Native) |
| **State** | React Context + TanStack Query 5 |
| **Storage** | AsyncStorage (offline-first, on-device) |
| **AI** | OpenAI Chat Completions API (JSON mode) |
| **Backend** | Express + tRPC 11 (type-safe API) |
| **Database** | MySQL via Drizzle ORM |
| **Build** | EAS Build (cloud-based Android/iOS) |

---

## Architecture

```
app/(tabs)/          Screen components (Expo Router file-based routing)
lib/                 Business logic, AI services, storage, state management
server/              Express + tRPC backend with Drizzle ORM
components/          Reusable UI components
hooks/               Custom React hooks (useColors, etc.)
types/               TypeScript interfaces and type definitions
```

### Design Decisions

- **Offline-first**: Notes and tasks live in AsyncStorage on the device. No server needed for core features. Internet is only needed for AI.
- **Smart token usage**: When you ask about tasks, only task data is sent to the AI. When you ask about notes, only notes are sent. This keeps API costs minimal.
- **JSON mode**: All AI responses use `response_format: { type: 'json_object' }` so the app always gets structured, parseable output — no random text.
- **Type-safe everything**: TypeScript from the UI to the database layer, with tRPC ensuring API contracts at compile time.
- **Keyboard-optimized chat**: The chat UI adapts when the keyboard opens — hides the hero section, collapses quick chips, and snaps the input bar flush against the keyboard.

---

## Scripts

| Command | What it does |
|---------|-------------|
| `pnpm dev` | Start backend + Metro bundler |
| `pnpm dev:server` | Start backend API only (port 3000) |
| `pnpm dev:metro` | Start Expo web only (port 8081) |
| `pnpm build` | Bundle server for production |
| `pnpm start` | Run production server |
| `pnpm check` | TypeScript type check |
| `pnpm lint` | ESLint |
| `pnpm format` | Prettier formatting |
| `pnpm test` | Run tests (Vitest) |
| `pnpm db:push` | Generate + run database migrations |

---

## Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

MIT License. See [LICENSE](LICENSE) for details.

---

<p align="center">
  Built with React Native, Expo, and OpenAI.<br/>
  <b>Your thoughts deserve an AI that remembers them.</b>
</p>
