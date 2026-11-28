# KharchaAI — AI-Powered Household Financial Agent for Pakistan
**DevFest Pakistan 2026 Buildathon Project**

## 1. Overview
KharchaAI is an Android-first mobile financial assistant designed specifically for Pakistani households. It simplifies tracking scattered daily expenses from Urdu/Roman Urdu voice notes, grocery receipts, handwritten bills, and utility bills (electricity, gas, water) using Google Cloud Vertex AI (Gemini 1.5) and Cloud Firestore.

## 2. Technology Stack
- **Mobile Application:** React Native, Expo, TypeScript (Android-First, Expo Go & EAS Build ready)
- **Backend:** Python 3.12, FastAPI, Pydantic
- **AI Agent Engine:** Google Cloud Vertex AI (Gemini 1.5 Pro & Flash) with tool calling
- **Database:** Google Cloud Firestore (Native mode)
- **File Storage:** Google Cloud Storage
- **Deployment:** Google Cloud Run (Containerized via Docker)
- **Currency & Localization:** Pakistani Rupee (PKR), Urdu & Roman Urdu support

## 3. Project Structure
```
KharchaAI/
├── mobile/          # React Native + Expo Android Application
├── backend/         # FastAPI Backend with Vertex AI Agents
└── docs/            # Architecture diagrams & buildathon assets
```

## 4. Google Cloud Configuration
- **Project ID:** `gen-lang-client-0154702453`
- **Region:** `us-central1`
- **Vertex AI:** Enabled
- **Firestore:** Active (Native mode)
