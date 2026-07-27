# Enterprise Decision Memory Full Stack

Frontend: Next.js + TypeScript. Backend: Python FastAPI. Data: Spanner Graph. LLM: Gemini. Animations: GSAP, Anime.js, StringTune, Motion.

## Backend
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

## Frontend
cd frontend
npm install
cp .env.local.example .env.local
npm run dev

Start with USE_MOCK_DATA=true. For Spanner, set it to false and run gcloud auth application-default login.
