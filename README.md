# FlyReady

Drone preflight / inflight / postflight checklists with QR codes, flight logging,
history, maintenance tracking and a fleet overview.

- `backend/` — FastAPI + MongoDB API (port 8001)
- `frontend/` — Expo (React Native) app for Android, iOS and web

## Run locally (Windows)

Prerequisites: Python 3.11+, Node 20+, MongoDB running on `localhost:27017`.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn server:app --host 0.0.0.0 --port 8001
```

On first start it seeds two accounts (see `auth_testing.md`) and three built-in
checklist templates per user.

### 2. Frontend

```powershell
cd frontend
npm install
npx expo start
```

Press `w` for the web version, or scan the QR code with the **Expo Go** app on your phone.

The backend URL comes from `frontend/.env.local` (local, not committed), which
overrides `frontend/.env` (the deployed Render URL):

- Web in this PC's browser: `EXPO_PUBLIC_BACKEND_URL=http://127.0.0.1:8001`
- Phone with Expo Go: use the PC's LAN IP, e.g. `EXPO_PUBLIC_BACKEND_URL=http://192.168.1.9:8001`
  (phone and PC on the same Wi-Fi; allow port 8001 through Windows Firewall)

Delete `.env.local` to use the deployed backend from `.env`.

### 3. Tests

With the backend running:

```powershell
cd backend
$env:EXPO_PUBLIC_BACKEND_URL="http://127.0.0.1:8001"; .venv\Scripts\python -m pytest tests -v
```

## Optional keys (backend/.env)

- `OPENWEATHER_API_KEY` — auto-fetch weather; without it the app falls back to manual entry.
- `GEMINI_API_KEY` — "import checklist from photo"; without it that option is unavailable.
