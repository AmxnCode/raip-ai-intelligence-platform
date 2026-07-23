# RAIP — Re'equil AI Intelligence Platform

An internal AI platform concept for a D2C skincare/haircare brand (modeled on
Re'equil): ingest business + market data, index it for retrieval, and let
each business department (R&D, Marketing, Sales, Executive, Social
Listening) ask questions of it through an LLM — with every answer scored
for groundedness and hallucination before it's shown.

Built as a hands-on demonstration of an applied AI/RAG platform: data
validation → embeddings → vector search → LLM → automated evaluation →
department-specific agents → dashboards.

## What actually works right now

Everything below has been run and verified end-to-end, not just scaffolded:

- Real LLM calls through OpenRouter, on **free-tier models** (`poolside/laguna-xs-2.1:free`,
  `nvidia/nemotron-3-ultra-550b-a55b:free`, `openai/gpt-oss-20b:free`), with a
  fallback chain so a single overloaded free model doesn't take the whole
  request down.
- Real, **live-collected data** — not just static sample CSVs:
  - Amazon.in product search via a headless-browser scraper (Playwright) — real competitor prices, ratings, review counts.
  - Google News RSS for competitor/brand mentions — no API key needed.
  - Reddit's anonymous JSON API and `pytrends` (Google Trends) were tried and are currently blocked from typical cloud egress — documented as a known gap rather than faked.
- A real evaluation engine: every RAG answer gets an LLM-as-judge score for
  groundedness, hallucination, confidence, and citation coverage, with an
  accept/reject threshold.
- A dashboard and five department pages, each showing live-computed charts
  (not hardcoded numbers) pulled straight from the vector store's metadata.

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Frontend — Next.js 15 / React 19              │
│  Dashboard │ Query │ Data Upload │ R&D · Marketing · Sales ·          │
│  Executive · Social (each: live charts + chat) │ Prompts │ Evaluation │
└───────────────────────────────┬────────────────────────────────────────┘
                                │  fetch("/api/v1/...")  (Next.js rewrites → :8000)
┌───────────────────────────────▼────────────────────────────────────────┐
│                        Backend — FastAPI                              │
│  ┌────────────┐  ┌───────────────────┐  ┌─────────────────────────┐   │
│  │ Auth (JWT) │  │ /dashboard/stats  │  │ /collect/amazon, /news  │   │
│  │ in-memory  │  │ (live aggregates) │  │ (live data collectors)  │   │
│  └────────────┘  └───────────────────┘  └─────────────────────────┘   │
│                                                                        │
│  Data Validation → Data Processing → Vector Store → RAG Pipeline      │
│  (schema/dupe     (clean, chunk,      (ChromaDB,      (retrieve top-k │
│   checks)          embed via           cosine sim)     → prompt →     │
│                    sentence-transf.)                    AI Gateway)   │
│                                                              │        │
│                                                              ▼        │
│                                              ┌───────────────────────┐│
│                                              │ AI Gateway            ││
│                                              │ OpenRouter, model     ││
│                                              │ routing + fallback    ││
│                                              │ chain per task type   ││
│                                              └──────────┬────────────┘│
│                                                         ▼             │
│                                              ┌───────────────────────┐│
│                                              │ Evaluation Engine     ││
│                                              │ groundedness /        ││
│                                              │ hallucination /       ││
│                                              │ confidence / citations││
│                                              └───────────────────────┘│
│                                                                        │
│  Department Agents: R&D · Marketing · Sales · Executive · Social ·    │
│  Performance Marketing — each wraps the RAG pipeline with a           │
│  department-specific prompt + target collection                     │
└───────────────────────────────┬────────────────────────────────────────┘
                                │
┌───────────────────────────────▼────────────────────────────────────────┐
│                        Storage                                        │
│  ChromaDB (persistent, on disk) — the real retrieval index            │
│  SQLite (configured, not actually queried by the running app)         │
│  In-memory dict — user accounts (resets on backend restart)           │
└────────────────────────────────────────────────────────────────────────┘
```

## Tech stack

**Actually running:**
- Backend: Python 3.14, FastAPI, Uvicorn, httpx
- AI: OpenRouter (free-tier models, see above), `sentence-transformers` for embeddings
- Vector store: ChromaDB (persistent, cosine similarity) — this is what retrieval actually queries
- Data collection: Playwright (Amazon scraping), raw `httpx` + XML parsing (Google News RSS)
- Data processing: pandas
- Frontend: Next.js 15, React 19, Tailwind CSS, Recharts, `lucide-react` icons
- Auth: JWT (`python-jose`), `passlib`/bcrypt for password hashing

**Present in the codebase but not actually wired into the running app** (inherited from the
original scaffold — kept for architectural completeness, not currently load-bearing):
- PostgreSQL, Redis, Celery — configured in `docker-compose.yml` / `pyproject.toml`, but no request path touches them
- FAISS — seeded alongside ChromaDB but retrieval only reads from ChromaDB
- Sentry, Prometheus, Langfuse — dependency-listed, not initialized
- LangChain — listed as a dependency; the actual RAG pipeline is hand-rolled (embed → ChromaDB → prompt → OpenRouter), no LangChain chains are used in the request path

## Core modules

| Module | What it does | Status |
|---|---|---|
| Data Validation | Schema checks, missing fields, duplicate rows on CSV/Excel upload | Real |
| Data Processing | Clean, normalize, chunk, embed | Real |
| Vector Store | ChromaDB, cosine similarity search | Real |
| Data Collection | Live Amazon scraper (Playwright) + Google News RSS | Real |
| AI Gateway | OpenRouter routing, per-task-type model selection, fallback chain, retry-with-backoff | Real |
| RAG Pipeline | Retrieve top-k → prompt → LLM → cited answer | Real |
| Evaluation Engine | LLM-as-judge: groundedness, hallucination, confidence, citation coverage | Real |
| R&D Intelligence | Competitor analysis, white-space finder | Real (against live + seeded data) |
| Marketing Intelligence | SEO keyword analysis, campaign ideas | Real (against seeded keyword data) |
| Social Listening | Sentiment analysis | Real (against seeded/live review + social data) |
| Executive AI | Cross-department summary | Real, but limited by what other departments have data for |
| Sales Intelligence | Performance analysis | **No real data source** — sales/revenue is internal business data, not scrapeable; UI shows this honestly instead of faking numbers |
| Performance Marketing | Ad analysis | Same gap as Sales — no real ad-spend data connected |
| Prompt Management | Versioning + rollback per department/task | Real |

## Data sources

- `backend/sample_data/*.csv` — seeded reference data (competitor products, customer reviews, SEO keywords, social posts). Realistic but static.
- `POST /api/v1/collect/amazon?query=...` — live Amazon.in product search, parsed from real rendered HTML via Playwright. Best-effort: Amazon actively fights bots, so occasional empty results are expected. No proxy rotation or CAPTCHA-bypass tooling is used.
- `POST /api/v1/collect/news?query=...` — live Google News RSS. Google's feed terms restrict this to personal/non-commercial use in a feed reader; fine for this demo, swap for a licensed news API before any commercial use.
- Reddit (anonymous JSON) and `pytrends` (unofficial Google Trends scraper) were attempted and currently get blocked/rate-limited from typical cloud egress — left undocumented as "working" on purpose; the honest state is they don't currently work here.

## Evaluation pipeline

Every RAG answer is scored before being returned:

1. **Groundedness** — is the answer supported by the retrieved sources?
2. **Hallucination** — does it contain claims not present in the sources?
3. **Confidence** — how confident is the model in its own answer?
4. **Citation coverage** — are `[Source: ...]` citations actually present and matched to real sources?
5. **Quality score** — a weighted composite of the above, with an accept/reject threshold.

## Known limitations (honest, not hidden)

- **Auth is in-memory** — registered users disappear on backend restart. Fine for a demo; would need a real DB-backed user table for production.
- **Free-tier LLMs are slow and occasionally flaky** — expect 20–100+ seconds per query, and rare failures when a free model is globally overloaded. A paid OpenRouter key removes this entirely.
- **Sales / Performance Marketing have no real data** — these need your actual business systems (POS, ad platforms), which can't be scraped from the public web.
- **PostgreSQL/Redis/Celery are configured but unused** — the app runs entirely on ChromaDB + SQLite-that's-never-queried + in-memory state. Don't assume `docker-compose up` gives you a fully wired production stack — the compose file predates this being a demo project.

## Quick start

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -e ".[dev]"
playwright install chromium   # needed for the Amazon collector
cp .env.example .env          # then add your OpenRouter key
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:3000`, click **Enter Demo Mode**, then **Load Sample Data**
on the Dashboard to seed the reference CSVs. API docs: `http://localhost:8000/docs`.

### Getting real (not just seeded) data in

```bash
curl -X POST "http://localhost:8000/api/v1/collect/amazon?query=reequil+shampoo" \
  -H "Authorization: Bearer $TOKEN"

curl -X POST "http://localhost:8000/api/v1/collect/news?query=Reequil+OR+Mamaearth+haircare" \
  -H "Authorization: Bearer $TOKEN"
```
