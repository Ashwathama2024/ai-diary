# Pulse — Lumi's proactive second brain

## What it is
Lumi shifts from a **passive container** (you save, you retrieve) to a **proactive second brain**
that reads everything you capture, notices patterns on its own, and *starts the conversation*:

> "3 tasks went quiet — did you forget them?"
> "You had 4 ideas about *marketing* last week. Want to follow up?"

Each insight is a tappable **Nudge**. Tapping it makes that note/task/cluster the context and
opens the AI page already primed to discuss it.

## Core loop
**Capture → Sense → Surface → Engage → Act**

| Stage | Implementation |
|---|---|
| Capture | notes / tasks / voice (existing) |
| Sense | `lib/pulse.ts` (heuristics, always-on) + `lib/pulse-ai.ts` (AI digest, on-demand) |
| Surface | `components/pulse-feed.tsx` + `nudge-card.tsx` on Home & AI page |
| Engage | tap nudge → `ai-chat` `seed` param auto-starts the chat with that context |
| Act | accept/reject AI suggestion cards (existing) |

## Cost model (chosen): heuristics always-on, AI on demand
- **Tier 0 heuristics** run free/instant on every render (`generateHeuristicNudges`): forgotten
  tasks, unfollowed ideas, topic bursts, stale notes, momentum.
- **Tier 1 AI digest** (`generateAiNudges`) runs only when the user taps **Refresh** in the Pulse
  feed; results are cached in AsyncStorage (`lumi_pulse_ai`) and persist between sessions.
- Dismissed nudges persist (`lumi_pulse_dismissed`). Master switch: `settings.pulseEnabled`.

## Data model
`Nudge { id, kind, source, icon, title, body, refType, refIds, starterPrompt, priority, createdAt }`
(`types/index.ts`). Stable `id` = `kind:sortedRefIds` so a dismissed nudge stays dismissed until
its underlying items change.

## Files
- `lib/pulse.ts` — heuristic engine (pure, testable)
- `lib/pulse-ai.ts` — on-demand AI synthesis (reuses `safeParseJSON`/`getAIModel`)
- `hooks/use-pulse.ts` — merges heuristic + cached AI nudges, dismiss/refresh
- `components/nudge-card.tsx`, `components/pulse-feed.tsx`
- `app/(tabs)/index.tsx` (Home feed), `app/(tabs)/ai-chat.tsx` (strip + `seed` handler), `settings.tsx` (toggle)

---

## Roadmap (full second-brain vision)

### ✅ Shipped (this cut)
- Heuristic Pulse feed on Home + AI page
- Tap-to-discuss (nudge → AI primed with context)
- On-demand AI digest (themes / did-you-follow-up / suggestions), cached
- Per-user control (Pulse toggle, dismiss, refresh)

### ✅ Tier 2 — deep-dive (shipped)
- `refIds` resolve into an inline **context bar** in the chat (chips of the exact notes/tasks
  in scope, tappable to open) + quick-action chips (Plan / Break into tasks / Summarize / Conclude).

### ✅ Tier 3 — life-OS (shipped)
- **Domain lenses** (`lib/lenses.ts`): Learning / Dev / Office / Personal — lens picker on the AI
  screen swaps the suggestion chips and tailors the AI via a system-prompt hint.
- **Spaced resurfacing**: a Pulse `resurface` nudge + an opt-in daily 9am push digest
  (`scheduleResurfaceDigest`, native, gated on the notifications + Pulse toggles, self-managed id).
- **Smart connections** (`lib/connections.ts`): keyword-overlap "Related notes" in the note view.
- **Semantic search** (`lib/embeddings.ts` + `lib/vector-store.ts`): OpenAI `text-embedding-3-small`
  with an on-device vector store (AsyncStorage), hash-based re-embed of only changed items, cosine
  ranking. Global search box on the AI screen (`components/semantic-search.tsx`).

### ▢ Open / future
- Re-embedding currently happens lazily on search; could move to a background sync on save.
- A lightweight note↔task link model would sharpen "did you follow up?".
- Embedding storage is JSON in AsyncStorage — fine for personal scale; revisit if libraries grow huge.
