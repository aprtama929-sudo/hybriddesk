# HybridDesk — notes that think on-device first

A #BuildHybridAI 2026 submission (Web/Chrome category). HybridDesk is an
offline-first smart notes app built on **Firebase AI Logic hybrid inference**:

- **Short notes (≤ 220 words)** are summarized, titled and tagged with
  `InferenceMode.PREFER_ON_DEVICE` — Gemini Nano runs locally in Chrome.
  The text never leaves the device: private, free, and it works offline.
  If Nano is unavailable, the SDK falls back to a cloud Gemini model
  automatically.
- **Long documents (> 220 words)** are escalated with
  `InferenceMode.ONLY_IN_CLOUD` for structured action-item extraction
  (JSON) — the workload on-device web inference (single-turn plain text)
  is not suited for.
- **Every result is labelled with where it actually ran.** The app reads
  `response.inferenceSource` (`ON_DEVICE` / `IN_CLOUD`, Firebase JS SDK
  ≥ 12.5) and renders a routing log: task, word count, requested mode,
  actual source, latency. Hybrid inference is demonstrated, not claimed.

Notes persist in **Firestore** (`users/{uid}/notes`, per-user rules) behind
**anonymous Authentication**. **App Check** is wired in (debug tokens are
accepted for submissions; see `src/firebase.ts`).

## Run it

```bash
npm install
cp .env.example .env   # fill in your Firebase web config
npm run dev            # http://localhost:5173
```

Without a `.env`, the app runs in a local demo mode (localStorage notes,
AI calls report `UNAVAILABLE`) so the UI and routing policy can be reviewed
before a Firebase project exists.

On-device inference needs Chrome ≥ 139 on desktop with the Prompt API /
Gemini Nano available; otherwise every `PREFER_ON_DEVICE` call transparently
falls back to the cloud — which is precisely the hybrid behaviour being
demonstrated, and the routing log shows it.

## Layout

- `src/ai/hybrid.ts` — hybrid routing policy + all Firebase AI Logic calls
- `src/firebase.ts` — Firebase init, App Check, anonymous auth
- `src/store.ts` — Firestore notes (localStorage fallback)
- `src/main.ts`, `index.html`, `src/styles.css` — UI
- `firebase.json`, `firestore.rules` — Hosting + Firestore config

## License

MIT (see `LICENSE`).
