# ResQFlow AI — Autonomous Emergency Response & Supply Chain Logistics Swarm

**ResQFlow AI** is an AI-powered emergency response and disaster supply chain command center built with **React**, **TypeScript**, **Firebase (Firestore + Cloud Functions)**, and **Google Gemini**.

It coordinates disaster monitoring, prioritized relief requests, multi-warehouse inventory safety, fleet management, and a **4-Agent Collaborative AI Workflow** protected by a mandatory **Human-in-the-Loop Approval Gate**.

---

## Key Features

1. **Overview Command Dashboard** — Real-time KPIs (active disasters, emergency requests, available relief supplies, active vehicles, completed deliveries, critical alerts), tactical map, alert feed, and prioritized relief queue.
2. **Disaster Monitoring & Interactive Map** — Interactive Leaflet map showing disaster impact zones, warehouses, requests, vehicles, and simulated delivery corridors across 3 scenarios (**Flood**, **Cyclone**, **Earthquake**).
3. **Emergency Request Management** — Create relief requests with Zod input validation, affected population counts, urgency levels, and automatic priority scoring (`0–100`).
4. **Supply Inventory & Over-Allocation Guardrails** — Tracks **Food Packets**, **Drinking Water**, **Medicines**, **Blankets**, and **First-Aid Kits** across multiple depots. Prevents assigning more supplies than are available in both the UI and atomic server-side transactions.
5. **Vehicle Management** — Tracks vehicle status (`available`, `in_transit`, `maintenance`), payload capacity, staging warehouse, and locations.
6. **4 Collaborative AI Agents (AI Agent Control Center)** — Server-side Google Gemini orchestration across:
   - **Agent 1: Disaster Intelligence Agent** — Analyzes disaster reports, simulated weather, hazard notes, and request priority.
   - **Agent 2: Supply Management Agent** — Checks inventory across depots and selects the optimal warehouse without exceeding stock.
   - **Agent 3: Route Optimization Agent** — Evaluates available vehicles, payload capacity, and hazard-detour simulated routes.
   - **Agent 4: Relief Coordination Agent** — Synthesizes a Proposed Relief Order and checklist for human review.
7. **Human-in-the-Loop Approval Gate** — No inventory is locked and no vehicle is dispatched until a human commander clicks **Approve & Dispatch** (or **Reject**).
8. **Delivery Tracking & Analytics** — Progresses deliveries (`Dispatched` → `In Transit` → `Arriving` → `Delivered`), automatically completes the linked request, releases the vehicle, and visualizes supply & response analytics.

> **Simulation Transparency:** All sample disasters, weather snapshots, GPS coordinates, and route ETAs are explicitly badged as **`SIMULATED`** demonstration data. Live weather or live GPS telemetry is never fabricated.

---

## Project Structure

```text
resqflow-ai/
├── firebase.json              # Firebase Hosting, Firestore rules, & Emulator config
├── firestore.rules            # Read-only client rules (mutations run server-side)
├── firestore.indexes.json     # Firestore composite indexes
├── functions/                 # Secure Server-Side Backend & Cloud Functions
│   └── src/
│       ├── shared/domain.ts   # Shared TypeScript types, Zod schemas, & domain math
│       ├── agents/            # 4 specialized AI agents
│       ├── services/          # DataStore (Firestore / Local JSON) & atomic inventory service
│       ├── orchestrator.ts    # Central 4-agent workflow pipeline
│       ├── geminiClient.ts    # Server-side @google/genai client (API key stays hidden)
│       ├── app.ts             # Express API router
│       ├── index.ts           # Firebase Cloud Function v2 entry point
│       └── localServer.ts     # Local Node dev server (runs without Java/Firebase CLI)
└── frontend/                  # React + TypeScript + Tailwind Command Center UI
    └── src/
        ├── config/firebase.ts # Firebase client SDK & Firestore listeners
        ├── hooks/             # Real-time command center state hook
        └── components/        # Dashboard, Map, Requests, Inventory, Fleet, Agents, Workflow, Tracking, Analytics
```

---

## Beginner Setup Guide (Run Locally in 3 Minutes)

### Prerequisites
- **Node.js 20+** (tested on Node 24) and **npm**
- *(Optional, for live AI reasoning)* A **Google Gemini API key** from Google AI Studio (`https://aistudio.google.com/`)

### 1. Install Dependencies
From the `resqflow-ai` folder:

```powershell
npm install
npm run install:all
```

### 2. Configure Your Server-Side Gemini API Key (Recommended)
Create `functions/.env` from `functions/.env.example`:

```powershell
Copy-Item functions\.env.example functions\.env
```

Open `functions/.env` and add your Gemini API key:

```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
PORT=5001
USE_FIRESTORE=false
```

> **Security Note:** Never put `GEMINI_API_KEY` inside `frontend/` or any `VITE_` variable. Keeping it in `functions/.env` ensures only the server accesses it.  
> If `GEMINI_API_KEY` is left blank, the backend automatically runs in a clearly badged **Rule-Based Fallback** mode so you can still test the full UI offline.

### 3. Start the App Locally
Run both the backend server (`http://127.0.0.1:5001`) and frontend (`http://localhost:5173`):

```powershell
npm run dev
```

Open **`http://localhost:5173`** in your browser!

---

## Running Automated Tests

Run all backend and frontend tests:

```powershell
npm test
```

Build both backend and frontend for production:

```powershell
npm run build
```

---

## Connecting Firebase Emulators or Deploying to Cloud Firebase

### Option A: Firebase Local Emulator Suite
1. Install Java JDK 17+ and Firebase CLI (`npm install -g firebase-tools`).
2. Copy `.env.example` to `frontend/.env` and set `VITE_USE_FIREBASE_EMULATOR=true`.
3. Build functions (`npm run build --prefix functions`) and run `firebase emulators:start`.

### Option B: Deploy to Cloud Firebase
1. Log in and select your project:
   ```powershell
   firebase login
   firebase use --add
   ```
2. Store your Gemini API key securely as a Firebase secret or environment variable in `functions/.env` (never commit `.env`):
   ```powershell
   firebase functions:secrets:set GEMINI_API_KEY
   ```
3. Update `frontend/.env` with your Firebase web app config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, etc.) and set `VITE_API_BASE_URL=/api`.
4. Build and deploy:
   ```powershell
   npm run build
   firebase deploy
   ```
