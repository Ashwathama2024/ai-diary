# Lumi — Future Expansion: the Ambient Second Brain

> Vision: Lumi stops being something you *open* and becomes something you *feed*. Anything you
> see, receive, or say can be sent to Lumi, which **understands it (vision/AI), remembers it, and
> recalls it conversationally** — then offers to act. All of it **private by default**: your data
> never leaks to anyone but the AI provider you explicitly authorize (your own key), and ideally
> not even there.

This builds directly on what already exists today: capture (notes/tasks/voice/attachments),
understanding (`lib/ai-chat-service.ts`, `lib/embeddings.ts`), memory (`lib/vector-store.ts`,
AsyncStorage), proactivity (`lib/pulse.ts`), and recall (semantic search + the AI page).

---

## 1. The core loop (extended)

**Ingest → Understand → Remember → Recall → Act**

| Stage | Today | Expansion |
|---|---|---|
| **Ingest** | manual notes/tasks/voice/files | a universal **Lumi Inbox**: share-to-Lumi, screenshots, email, WhatsApp, call/SMS metadata |
| **Understand** | text AI + embeddings | **vision** (screenshots/docs/photos), OCR, transcription, entity/PII extraction |
| **Remember** | notes/tasks + vectors | a unified **Memory** store of "captures" with source, summary, embedding |
| **Recall** | semantic search, Pulse | "what have I sent?" → Lumi narrates what it saved, grouped by source/topic |
| **Act** | accept/reject AI cards | "want me to make a task / reminder / note from this?" |

**Marquee example (the screenshot flow):**
1. You screenshot a document and **Share → Lumi**.
2. Lumi runs **vision** → "Invoice from Acme, ₹12,400, due 30 Jun."
3. It's stored as a **capture** (image kept on-device, summary + embedding indexed).
4. Later: *"what all have I sent?"* → "You saved a screenshot about an **Acme invoice (₹12,400, due Jun 30)**. Want me to create a task to pay it?" → **Yes** → task created with due date + reminder.

---

## 2. Capture channels (mechanism + honest feasibility)

RN/Expo + platform policy heavily shape what's possible. Ranked by feasibility:

| Channel | Mechanism | Feasibility | Notes |
|---|---|---|---|
| **Share-to-Lumi** (screenshots, images, docs, links, selected text) | Android **Share Intent** + iOS **Share Extension** | ✅ High | The universal entry point. Needs a **dev build** (config plugin), not Expo Go. Works for screenshots the user takes anywhere. |
| **In-app camera / photo pick** | `expo-image-picker` / `expo-camera` | ✅ High | "Snap a receipt/whiteboard" → vision. Already Expo-supported. |
| **Email** | Gmail/Outlook **OAuth read-only API**, or a **forward-to** address (`me@lumi…`) | ⚠️ Medium | OAuth = scoped, revocable, no password. Forwarding is simplest + privacy-clean (user chooses what to send). Full inbox sync is heavier + more sensitive. |
| **WhatsApp** | **Share-sheet → Lumi** (manual), or **WhatsApp Business Cloud API** to a Lumi number | ⚠️ Limited | Reading personal chat history is **not possible / against ToS**. Realistic = user shares a message/screenshot to Lumi, or forwards to a Lumi Business number. |
| **Call / missed-call metadata** | Android `READ_CALL_LOG` | ⚠️ Android-only, policy-gated | Google Play restricts call-log access (needs an approved use case). **iOS has no public call-log API.** CallKit only sees calls while the app runs. |
| **SMS metadata** | Android `READ_SMS` | ⚠️ Android-only, policy-gated | Same Play Store restriction. **iOS: not accessible.** |
| **Call recordings** | — | ❌ Mostly no | Blocked on iOS; legally restricted (two-party consent) and largely blocked on modern Android. Out of scope. |
| **Voice memos / dictation** | `expo-audio` + Whisper (already in app) | ✅ High | Already built; extend to longer captures. |

**Design implication:** lead with **Share-to-Lumi + camera + email-forward** (high feasibility,
privacy-clean, cross-platform). Treat call/SMS as **Android-only, opt-in, metadata-only**. Be
upfront in-app about what each platform can and can't do.

---

## 3. Architecture additions

New, additive modules — they slot beside today's libs without disturbing them:

- **`types`: `Capture`** — `{ id, source: 'screenshot'|'photo'|'email'|'whatsapp'|'call'|'share'|'voice', mediaUri?, mimeType?, rawText?, summary, entities?, createdAt, status }`.
- **`lib/capture-queue.ts`** — append-only inbox of incoming captures (offline-first); processes them through the pipeline; retries.
- **`lib/vision.ts`** — vision summarization (e.g. GPT‑4o vision via the user's key) **or** on-device OCR (ML Kit / Tesseract / `vision-camera` text recognition) for a no-cloud path. Produces `summary` + `entities` (amounts, dates, names).
- **Memory** — reuse `lib/vector-store.ts`: each capture's summary is embedded and indexed, so semantic search already covers captures. Pulse (`lib/pulse.ts`) gains a `capture_followup` nudge ("you saved an invoice — pay it?").
- **Recall** — `ai-chat-service` gains capture context, so *"what have I sent?"* and *"show me what I saved about X"* work, with **accept/reject** action cards (already built) to turn a capture into a note/task/reminder.
- **Native glue (dev build required)** — Share Extension (iOS) / Share Intent (Android) plugin; optional Android call-log reader module behind a feature flag.
- **Backend (only if a channel needs it)** — email-forward relay or WhatsApp Business webhook. Must be **pass-through/ephemeral or self-hostable** (see privacy). The current server only does OAuth and stays that way otherwise.

---

## 4. Privacy & security (non-negotiable, by design)

The product promise is **"your private data doesn't leak anywhere."** Concretely:

- **Local-first storage.** Captures, media, summaries, and vectors live **on the device** (filesystem + AsyncStorage), exactly like notes/tasks today. No Lumi-operated database of personal content.
- **Your keys, your provider.** AI/vision/embeddings calls go **directly from the device to the provider you authorize, under your own API key** — never through a Lumi server. Sending to OpenAI is the one place data leaves the device; it's explicit and under your account/agreement.
- **On-device option.** Offer **on-device OCR/vision** (ML Kit / Tesseract) and on-device/local embeddings so a fully **no-cloud** mode is possible for the privacy-maximalist.
- **Encryption at rest.** API keys in `expo-secure-store` (already used); encrypt the capture store + media (SQLCipher / encrypted FS) so a stolen device ≠ readable data.
- **Granular, revocable consent.** Each channel is **off by default**, enabled individually, with a plain-language explanation of exactly what is read and where it goes. One-tap disable + purge per channel.
- **Data minimization & redaction.** Strip/mask secrets (OTPs, passwords, full card numbers) **before** anything is sent to an AI; store metadata not full content where that suffices (e.g. call logs = number + time, not recordings).
- **Retention & control.** Per-source retention windows, "delete everything", and full **export** (it's the user's brain — they own it).
- **No third-party analytics on content.** Telemetry, if any, is anonymous and content-free.
- **Transparency log.** An in-app "what left the device, when, to whom" ledger so the privacy claim is auditable, not just asserted.
- **Legal guardrails.** Call recording is excluded; call/SMS access is region/policy-gated and clearly labeled.

**The honest tradeoff to surface in-app:** cloud AI (OpenAI vision) gives the best understanding but
means data touches a provider under your key; on-device gives weaker understanding but never leaves
the phone. Let the user choose per capture or globally.

---

## 5. Phased roadmap

1. **Capture foundation** — `Capture` type, `lib/capture-queue.ts`, a "Lumi Inbox" screen, camera/photo capture, vision summary (cloud, user key) → stored + embedded + searchable. *(All Expo-compatible except none; needs no native build.)*
2. **Share-to-Lumi** — iOS Share Extension + Android Share Intent (dev build) so screenshots/docs/links from any app land in the Inbox. The marquee experience.
3. **Recall & act** — "what have I sent?" narration + capture→task/reminder/note action cards + a `capture_followup` Pulse nudge.
4. **Email** — forward-to address first (privacy-clean), then optional Gmail/Outlook OAuth read.
5. **On-device privacy mode** — ML Kit OCR + encrypted capture store + the transparency ledger.
6. **WhatsApp (share/Business API)** and **Android call/SMS metadata** — opt-in, clearly bounded by platform policy.

## 6. Open decisions
- **Vision provider** default: cloud (GPT‑4o, best) vs on-device OCR (most private) — likely a user toggle.
- **Dev build adoption**: Share Extensions + call-log access require leaving Expo Go for an EAS dev/standalone build. Worth confirming before Phase 2.
- **Any relay at all?** Email-forward / WhatsApp Business need an endpoint; decide self-hosted vs managed, and keep it strictly pass-through.
- **Encrypted store**: SQLCipher (via a DB swap) vs app-level encryption over AsyncStorage.
