# Media Graph — Private On-Device Taste Mapping Meets Cloud Social Discovery

**Hackathon Submission for `#BuildHybridAI` (Web / Chrome Track & Grand Prize)**  
**License:** Apache-2.0

Media Graph unifies **movies, books, and music** into a single interactive taste graph. It runs fast, private, offline-capable AI tasks directly on the user's device via **Chrome Gemini Nano 4** and **Firebase AI Logic (`InferenceMode.PREFER_ON_DEVICE`)**, while seamlessly falling back to **Cloud Gemini (`InferenceMode.PREFER_IN_CLOUD`)** for multi-user social consensus in shared Watch Night and Book Club rooms.

---

## Architecture & Repository Structure

```text
media-graph/
├── LICENSE                         # Apache-2.0 License
├── firestore.rules                 # Production Firestore Security Rules
├── firestore.indexes.json          # Composite indexes for mediaType & vibeTags
├── firebase.json                   # Firebase Hosting & Firestore configuration
├── packages/
│   └── shared/                     # Shared Core: Firebase AI Logic service, JSON Schemas, Graph Engine
│       └── src/
│           ├── aiService.ts        # Runtime firebase/ai hybrid inference + telemetry wrapper
│           ├── schemas.ts          # Structured Schema definitions for Gemini Nano & Cloud Gemini
│           ├── graphEngine.ts      # Cross-media Taste Edge & Vibe Cluster computation
│           └── seedData.ts         # Pre-populated cross-media nodes for zero-friction Judge testing
└── apps/
    ├── web/                        # Next.js 15 App: Card-Deck Gallery Landing Page + Interactive Hybrid Studio
    └── extension/                  # Manifest V3 Chrome Extension for 1-click tab capture
```

---

## Quick Start (Local Development & Judge Testing)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the development server:**
   ```bash
   npm run dev
   ```
3. **Open in Chrome:**
   Visit `http://localhost:3000` to experience the **Card-Deck Gallery Landing Page** and click **"⚡ Launch Hybrid AI Studio"** (in the header or hero) to test all 4 hybrid AI features live.

---

## Configuring Firebase AI Logic & Chrome Gemini Nano 4

1. Copy `.env.example` to `apps/web/.env.local` and fill in your Firebase project keys:
   ```bash
   cp .env.example apps/web/.env.local
   ```
2. **Enable Chrome Built-In Gemini Nano 4 (for `PREFER_ON_DEVICE`):**
   - Open `chrome://flags/#optimization-guide-on-device-model` → Set to **Enabled BypassPerfRequirement**
   - Open `chrome://flags/#prompt-api-for-gemini-nano` → Set to **Enabled**
   - Relaunch Chrome. The **Judge Telemetry HUD** at the top of the Studio automatically probes and displays your live on-device model status and latency (`⚡ On-Device (Gemini Nano 4)` vs `☁️ Cloud Fallback (Gemini)`).
