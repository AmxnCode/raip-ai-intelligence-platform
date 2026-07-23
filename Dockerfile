FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY backend/pyproject.toml .
RUN pip install --no-cache-dir -e ".[dev]" 2>/dev/null || pip install --no-cache-dir \
    fastapi uvicorn sqlalchemy asyncpg pydantic pydantic-settings \
    python-dotenv python-multipart httpx openai anthropic \
    langchain langchain-community langchain-openai langchain-anthropic \
    sentence-transformers chromadb faiss-cpu pandas openpyxl \
    python-jose passlib redis celery structlog aiofiles tiktoken \
    prometheus-client sentry-sdk

COPY backend/ .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
