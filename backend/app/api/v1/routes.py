from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from app.core.security import get_current_user
from app.schemas.schemas import (
    QueryRequest, QueryResponse, DataSourceResponse,
    PromptTemplateCreate, PromptTemplateResponse, EvaluationResponse,
    DataValidationResult,
)
from app.modules.data_validation.validator import DataValidator
from app.modules.data_processing.processor import data_processor
from app.modules.rag.pipeline import RAGPipeline
from app.modules.evaluation.engine import evaluation_engine
from app.modules.ai_gateway.gateway import AIGateway, MODEL_ROUTING
from app.modules.prompt_management.manager import prompt_manager
from app.modules.vector_store.chroma_store import vector_store
from app.modules.departments.rd_marketing import RDMarketingAgent
from app.modules.departments.sales import SalesAgent
from app.modules.departments.executive import ExecutiveAgent
from app.modules.departments.social_listening import SocialListeningAgent
from app.modules.departments.performance_marketing import PerformanceMarketingAgent
from app.services.seed import seeder
from app.modules.data_collection.scraper import scraper
from app.modules.data_collection.news_collector import news_collector
from app.modules.data_collection.keyword_discovery import keyword_discovery
from app.modules.data_collection.query_pools import (
    BRAND_NEWS_QUERIES, BRAND_VIDEO_QUERIES, KEYWORD_SEED_PHRASES, AMAZON_PRODUCT_QUERIES, AMAZON_CATEGORY_QUERIES,
)
from app.core.logging import get_logger
import time
import os
import uuid
import random

logger = get_logger("api")
router = APIRouter()

rag = RAGPipeline()
ai_gateway = AIGateway()
validator = DataValidator()


async def _log_evaluation(question: str, answer: str, department: str, model_used: str, evaluation: dict) -> None:
    await data_processor.process_text_documents(
        documents=[f"Q: {question}\nA: {answer[:500]}"],
        metadata=[{
            "source_name": "evaluation_log",
            "question": question,
            "department": department,
            "model_used": model_used,
            "groundedness_score": evaluation["groundedness_score"],
            "hallucination_score": evaluation["hallucination_score"],
            "confidence_score": evaluation["confidence_score"],
            "citation_coverage": evaluation["citation_coverage"],
            "quality_score": evaluation["quality_score"],
            "is_accepted": evaluation["is_accepted"],
            "logged_at": time.time(),
        }],
        collection_name="evaluation_history",
        source_id=str(uuid.uuid4()),
    )


@router.post("/query", response_model=dict)
async def query_intelligence(request: QueryRequest, user=Depends(get_current_user)):
    start = time.time()
    department = request.department.value

    collection_map = {
        "r_and_d": "competitors",
        "marketing": "marketing_data",
        "sales": "sales_data",
        "executive": "business_data",
        "social_listening": "social_media",
        "performance_marketing": "ads_data",
    }
    collection = collection_map.get(department, "default")

    result = await rag.query(
        question=request.question,
        collection_name=collection,
        task_type="analysis",
        where=request.context_filters,
    )

    evaluation = await evaluation_engine.evaluate(
        question=request.question,
        answer=result["answer"],
        sources=result["sources"],
    )

    await _log_evaluation(
        question=request.question, answer=result["answer"], department=department,
        model_used=result["model_used"], evaluation=evaluation,
    )

    latency = (time.time() - start) * 1000

    return {
        "answer": result["answer"],
        "sources": result["sources"],
        "model_used": result["model_used"],
        "evaluation": evaluation,
        "latency_ms": round(latency, 2),
        "tokens": result["tokens"],
        "cost": result["cost"],
        "department": department,
    }


@router.post("/ingest")
async def ingest_data(
    file: UploadFile = File(...),
    source_name: str = "",
    collection_name: str = "default",
    department: str = "default",
    user=Depends(get_current_user),
):
    upload_dir = "/tmp/raip_uploads"
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{uuid.uuid4()}_{file.filename}")

    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    source_type = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else "csv"

    validation = await validator.validate(file_path, source_type)
    if not validation.is_valid and validation.total_rows == 0:
        raise HTTPException(status_code=400, detail={"validation_errors": validation.errors})

    result = await data_processor.process_file(
        file_path=file_path,
        source_type=source_type,
        source_name=source_name or file.filename,
        collection_name=collection_name,
        source_id=str(uuid.uuid4()),
    )

    os.remove(file_path)

    return {
        "status": "success",
        "validation": validation.model_dump(),
        "processing": result,
    }


@router.get("/collections")
async def list_collections(user=Depends(get_current_user)):
    return {"collections": vector_store.list_collections()}


@router.get("/collections/{name}/search")
async def search_collection(name: str, q: str, n: int = 5, user=Depends(get_current_user)):
    results = await vector_store.search(collection_name=name, query=q, n_results=n)
    return {"results": results}


@router.get("/collections/{name}/browse")
async def browse_collection(
    name: str,
    page: int = 1,
    page_size: int = 25,
    source_name: str = None,
    sentiment: str = None,
    platform: str = None,
    trend: str = None,
    user=Depends(get_current_user),
):
    where_clauses = []
    if source_name:
        names = [s.strip() for s in source_name.split(",") if s.strip()]
        where_clauses.append({"source_name": {"$in": names}} if len(names) > 1 else {"source_name": names[0]})
    if sentiment:
        where_clauses.append({"sentiment": sentiment})
    if platform:
        where_clauses.append({"platform": platform})
    if trend:
        where_clauses.append({"trend": trend})

    where = None
    if len(where_clauses) == 1:
        where = where_clauses[0]
    elif len(where_clauses) > 1:
        where = {"$and": where_clauses}

    page = max(1, page)
    page_size = max(1, min(page_size, 100))
    offset = (page - 1) * page_size

    items, total = await vector_store.browse(name, limit=page_size, offset=offset, where=where)
    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/prompts")
async def list_prompts(department: str = None, user=Depends(get_current_user)):
    return {"prompts": prompt_manager.list_prompts(department)}


@router.post("/prompts")
async def create_prompt(request: PromptTemplateCreate, user=Depends(get_current_user)):
    prompt_manager.update_prompt(request.department.value, request.name, request.template)
    return {"status": "created", "department": request.department, "task": request.name}


@router.post("/prompts/rollback")
async def rollback_prompt(department: str, task: str, user=Depends(get_current_user)):
    success = prompt_manager.rollback_prompt(department, task)
    if not success:
        raise HTTPException(status_code=404, detail="No previous version to rollback to")
    return {"status": "rolled_back"}


@router.post("/evaluate")
async def evaluate_response(
    question: str,
    answer: str,
    sources: list[dict] = [],
    user=Depends(get_current_user),
):
    return await evaluation_engine.evaluate(question=question, answer=answer, sources=sources)


@router.get("/rd/competitor-analysis")
async def competitor_analysis(q: str, user=Depends(get_current_user)):
    agent = RDMarketingAgent()
    return await agent.competitor_analysis(q)


@router.get("/rd/white-space")
async def white_space(q: str, user=Depends(get_current_user)):
    agent = RDMarketingAgent()
    return await agent.white_space_analysis(q)


@router.get("/marketing/seo-keywords")
async def seo_keywords(q: str, user=Depends(get_current_user)):
    agent = RDMarketingAgent()
    return await agent.seo_keywords(q)


@router.get("/marketing/campaign-ideas")
async def campaign_ideas(q: str, user=Depends(get_current_user)):
    agent = RDMarketingAgent()
    return await agent.campaign_ideas(q)


@router.get("/sales/performance")
async def sales_performance(q: str, user=Depends(get_current_user)):
    agent = SalesAgent()
    return await agent.sales_performance(q)


@router.get("/executive/summary")
async def executive_summary(user=Depends(get_current_user)):
    agent = ExecutiveAgent()
    return await agent.daily_summary()


@router.get("/social/sentiment")
async def sentiment(q: str, user=Depends(get_current_user)):
    agent = SocialListeningAgent()
    return await agent.sentiment_analysis(q)


@router.get("/perf-marketing/ads")
async def ad_analysis(q: str, user=Depends(get_current_user)):
    agent = PerformanceMarketingAgent()
    return await agent.ad_performance(q)


@router.post("/seed")
async def seed_demo_data(user=Depends(get_current_user)):
    results = await seeder.seed_all()
    collections = vector_store.list_collections()
    return {
        "status": "success",
        "seeded": results,
        "collections": collections,
    }


@router.post("/collect/amazon")
async def collect_amazon(
    query: str,
    collection_name: str = "competitors",
    max_results: int = 15,
    user=Depends(get_current_user),
):
    products = await scraper.scrape_amazon_search(query, max_results=max_results)
    if not products:
        raise HTTPException(status_code=502, detail="Amazon returned no results (layout change or blocked request)")

    documents = [
        f"Product: {p['name']}\nPrice: ₹{p['price']}\nRating: {p['rating']}\nReviews: {p['review_count']}\nSource: Amazon.in live search"
        for p in products
    ]
    metadatas = [
        {
            "source_name": "amazon_live",
            "asin": p["asin"],
            "price": p["price"],
            "rating": p["rating"],
            "query": query,
        }
        for p in products
    ]

    result = await data_processor.process_text_documents(
        documents=documents,
        metadata=metadatas,
        collection_name=collection_name,
        source_id=str(uuid.uuid4()),
    )
    return {"status": "success", "collected": len(products), "processing": result}


@router.post("/collect/news")
async def collect_news(
    query: str,
    collection_name: str = "marketing_data",
    limit: int = 20,
    user=Depends(get_current_user),
):
    items = await news_collector.search(query, limit=limit)
    if not items:
        raise HTTPException(status_code=502, detail="No news results returned (query too narrow, or feed unavailable)")

    documents = [
        f"Headline: {i['title']}\nSource: {i['source']}\nPublished: {i['published']}\nSummary: {i['description']}"
        for i in items
    ]
    metadatas = [
        {"source_name": "google_news_live", "source_pub": i["source"], "published": i["published"], "link": i["link"], "query": query}
        for i in items
    ]

    result = await data_processor.process_text_documents(
        documents=documents,
        metadata=metadatas,
        collection_name=collection_name,
        source_id=str(uuid.uuid4()),
    )
    return {"status": "success", "collected": len(items), "processing": result}


async def _dedupe_and_store(collection_name, source_name, key_field, items, document_fn, metadata_fn):
    """Only stores items whose `key_field` hasn't been seen before for this
    source. Returns (new_count, checked_count) so callers can honestly report
    "no new data found" instead of re-adding the same thing every refresh."""
    existing_metas = await vector_store.get_all_metadata(collection_name)
    existing_keys = {
        m.get(key_field) for m in existing_metas
        if m.get("source_name") == source_name and m.get(key_field)
    }

    fresh = [it for it in items if it.get(key_field) and it[key_field] not in existing_keys]
    if not fresh:
        return 0, len(items)

    await data_processor.process_text_documents(
        documents=[document_fn(it) for it in fresh],
        metadata=[metadata_fn(it) for it in fresh],
        collection_name=collection_name,
        source_id=str(uuid.uuid4()),
    )
    return len(fresh), len(items)


@router.post("/collect/news/auto")
async def collect_news_auto(rounds: int = 2, user=Depends(get_current_user)):
    queries = random.sample(BRAND_NEWS_QUERIES, min(rounds, len(BRAND_NEWS_QUERIES)))
    all_items = []
    for q in queries:
        items = await news_collector.search(q, limit=10)
        for i in items:
            i["_query"] = q
        all_items.extend(items)

    new_count, checked = await _dedupe_and_store(
        collection_name="marketing_data",
        source_name="google_news_live",
        key_field="link",
        items=all_items,
        document_fn=lambda i: f"Headline: {i['title']}\nSource: {i['source']}\nPublished: {i['published']}\nSummary: {i['description']}",
        metadata_fn=lambda i: {
            "source_name": "google_news_live", "source_pub": i["source"],
            "published": i["published"], "link": i["link"], "query": i["_query"],
        },
    )
    return {
        "queries_used": queries,
        "checked": checked,
        "new_items": new_count,
        "message": f"Found {new_count} new article(s)" if new_count else "No new data found",
    }


@router.post("/collect/keywords/auto")
async def collect_keywords_auto(rounds: int = 3, user=Depends(get_current_user)):
    seeds = random.sample(KEYWORD_SEED_PHRASES, min(rounds, len(KEYWORD_SEED_PHRASES)))
    all_items = []
    for seed in seeds:
        suggestions = await keyword_discovery.discover(seed, max_results=8)
        all_items.extend(suggestions)

    new_count, checked = await _dedupe_and_store(
        collection_name="marketing_data",
        source_name="keyword_discovery_live",
        key_field="keyword",
        items=all_items,
        document_fn=lambda i: f"Keyword (live discovery): {i['keyword']}\nDiscovered from seed: \"{i['seed_phrase']}\"",
        metadata_fn=lambda i: {
            "source_name": "keyword_discovery_live", "keyword": i["keyword"], "seed_phrase": i["seed_phrase"],
        },
    )
    return {
        "seeds_used": seeds,
        "checked": checked,
        "new_items": new_count,
        "message": f"Found {new_count} new keyword(s)" if new_count else "No new data found",
    }


@router.post("/collect/youtube/auto")
async def collect_youtube_auto(rounds: int = 2, user=Depends(get_current_user)):
    queries = random.sample(BRAND_VIDEO_QUERIES, min(rounds, len(BRAND_VIDEO_QUERIES)))
    all_items = []
    for q in queries:
        videos = await scraper.scrape_youtube_search(q, max_results=6)
        for v in videos:
            v["_query"] = q
        all_items.extend(videos)

    new_count, checked = await _dedupe_and_store(
        collection_name="social_media",
        source_name="youtube_live",
        key_field="url",
        items=all_items,
        document_fn=lambda i: f"Platform: YouTube\nTitle: {i['title']}\nChannel: {i['channel']}\n{i['meta']}\nSearch: {i['_query']}",
        metadata_fn=lambda i: {
            "source_name": "youtube_live", "platform": "YouTube", "channel": i["channel"],
            "url": i["url"], "query": i["_query"],
        },
    )
    return {
        "queries_used": queries,
        "checked": checked,
        "new_items": new_count,
        "message": f"Found {new_count} new video mention(s)" if new_count else "No new data found",
    }


@router.post("/collect/reviews/auto")
async def collect_reviews_auto(user=Depends(get_current_user)):
    query = random.choice(AMAZON_PRODUCT_QUERIES)
    products = await scraper.scrape_amazon_search(query, max_results=5)
    if not products:
        return {
            "query_used": query, "checked": 0, "new_items": 0,
            "message": "No new data found (Amazon returned no products for this query)",
        }

    sample_products = random.sample(products, min(2, len(products)))
    all_reviews = []
    for prod in sample_products:
        revs = await scraper.scrape_amazon_reviews(prod["asin"], product_name=prod["name"], max_results=6)
        all_reviews.extend(revs)

    def parse_rating(r):
        try:
            return float(r.split(" out of")[0])
        except (ValueError, AttributeError, IndexError):
            return None

    new_count, checked = await _dedupe_and_store(
        collection_name="reviews",
        source_name="customer_reviews_live",
        key_field="review_id",
        items=all_reviews,
        document_fn=lambda r: f"Product: {r['product_name']}\nReview: {r['title'] or ''}\n{r['body']}\nRating: {r['rating']}\nAuthor: {r['author']}\nDate: {r['date']}",
        metadata_fn=lambda r: {
            "source_name": "customer_reviews_live", "product_name": r["product_name"], "asin": r["asin"],
            "rating": parse_rating(r["rating"]), "platform": "Amazon", "review_id": r["review_id"],
        },
    )
    return {
        "query_used": query,
        "products_checked": [p["name"] for p in sample_products],
        "checked": checked,
        "new_items": new_count,
        "message": f"Found {new_count} new review(s)" if new_count else "No new data found",
    }


def _parse_review_count(text):
    if not text:
        return None
    t = text.strip("()").upper().replace(",", "")
    try:
        if t.endswith("K"):
            return int(float(t[:-1]) * 1_000)
        if t.endswith("M"):
            return int(float(t[:-1]) * 1_000_000)
        return int(t)
    except ValueError:
        return None


@router.post("/collect/amazon/auto")
async def collect_amazon_auto(category: bool = True, user=Depends(get_current_user)):
    pool = AMAZON_CATEGORY_QUERIES if category else AMAZON_PRODUCT_QUERIES
    query = random.choice(pool)
    products = await scraper.scrape_amazon_search(query, max_results=15)
    if not products:
        return {"query_used": query, "checked": 0, "new_items": 0, "message": "No new data found (Amazon returned no products)"}

    new_count, checked = await _dedupe_and_store(
        collection_name="competitors",
        source_name="amazon_live",
        key_field="asin",
        items=products,
        document_fn=lambda p: f"Product: {p['name']}\nPrice: ₹{p['price']}\nRating: {p['rating']}\nReviews: {p['review_count']}\nSource: Amazon.in live search",
        metadata_fn=lambda p: {
            "source_name": "amazon_live", "asin": p["asin"], "price": p["price"], "rating": p["rating"],
            "review_count": _parse_review_count(p.get("review_count")), "query": query,
        },
    )
    return {
        "query_used": query,
        "checked": checked,
        "new_items": new_count,
        "message": f"Found {new_count} new product(s)" if new_count else "No new data found",
    }


@router.post("/collect/all/auto")
async def collect_all_auto(user=Depends(get_current_user)):
    """One-click refresh across every live source — for Executive, who wants
    a current picture before a briefing without visiting four pages."""
    results = {}
    for name, coro in [
        ("amazon_products", collect_amazon_auto(category=True, user=user)),
        ("news", collect_news_auto(rounds=2, user=user)),
        ("keywords", collect_keywords_auto(rounds=2, user=user)),
        ("youtube", collect_youtube_auto(rounds=1, user=user)),
        ("reviews", collect_reviews_auto(user=user)),
    ]:
        try:
            results[name] = await coro
        except Exception as e:
            results[name] = {"new_items": 0, "message": f"Failed: {str(e)[:150]}"}

    total_new = sum(r.get("new_items", 0) for r in results.values())
    return {
        "sources": results,
        "total_new_items": total_new,
        "message": f"Found {total_new} new item(s) across all sources" if total_new else "No new data found anywhere",
    }


@router.get("/stats")
async def get_stats(user=Depends(get_current_user)):
    collections = vector_store.list_collections()
    stats = {}
    for coll in collections:
        try:
            count = await vector_store.count(coll)
            stats[coll] = {"indexed": True, "sample_count": count}
        except Exception:
            stats[coll] = {"indexed": False, "sample_count": 0}
    return {
        "collections": collections,
        "stats": stats,
        "total_collections": len(collections),
    }


@router.get("/evaluation/stats")
async def evaluation_stats(user=Depends(get_current_user)):
    metas = await vector_store.get_all_metadata("evaluation_history")
    if not metas:
        return {
            "total_evaluated": 0, "acceptance_rate": None, "avg_groundedness": None,
            "avg_hallucination": None, "avg_confidence": None, "avg_quality": None,
            "by_department": {},
        }

    def avg(field):
        vals = [m[field] for m in metas if isinstance(m.get(field), (int, float))]
        return round(sum(vals) / len(vals), 4) if vals else None

    accepted = sum(1 for m in metas if m.get("is_accepted"))
    by_dept: dict = {}
    for m in metas:
        dept = m.get("department", "unknown")
        by_dept[dept] = by_dept.get(dept, 0) + 1

    return {
        "total_evaluated": len(metas),
        "acceptance_rate": round(accepted / len(metas), 4),
        "avg_groundedness": avg("groundedness_score"),
        "avg_hallucination": avg("hallucination_score"),
        "avg_confidence": avg("confidence_score"),
        "avg_quality": avg("quality_score"),
        "by_department": by_dept,
    }


@router.get("/dashboard/stats")
async def dashboard_stats(user=Depends(get_current_user)):
    async def counts_by(collection_name: str, field: str) -> dict:
        metas = await vector_store.get_all_metadata(collection_name)
        out: dict = {}
        for m in metas:
            key = m.get(field)
            if key is None:
                continue
            out[key] = out.get(key, 0) + 1
        return out

    competitor_metas = await vector_store.get_all_metadata("competitors")
    review_metas = await vector_store.get_all_metadata("reviews")
    social_metas = await vector_store.get_all_metadata("social_media")
    keyword_metas = await vector_store.get_all_metadata("marketing_data")

    brand_counts: dict = {}
    brand_prices: dict = {}
    for m in competitor_metas:
        brand = m.get("brand")
        price = m.get("price")
        if brand is None:
            continue
        brand_counts[brand] = brand_counts.get(brand, 0) + 1
        if isinstance(price, (int, float)):
            brand_prices.setdefault(brand, []).append(price)

    avg_price_by_brand = {
        brand: round(sum(prices) / len(prices), 2) for brand, prices in brand_prices.items()
    }

    sentiment_counts = {"positive": 0, "neutral": 0, "negative": 0}
    for m in review_metas:
        s = (m.get("sentiment") or "").lower()
        if s in sentiment_counts:
            sentiment_counts[s] += 1

    platform_counts: dict = {}
    for m in social_metas:
        platform = m.get("platform")
        if platform:
            platform_counts[platform] = platform_counts.get(platform, 0) + 1

    top_keywords = sorted(
        [
            {"keyword": m.get("keyword"), "volume": m.get("volume", 0)}
            for m in keyword_metas
            if m.get("keyword")
        ],
        key=lambda k: k["volume"],
        reverse=True,
    )[:8]

    return {
        "collection_counts": {
            "competitors": len(competitor_metas),
            "reviews": len(review_metas),
            "seo_keywords": len(keyword_metas),
            "social_posts": len(social_metas),
        },
        "brand_product_counts": brand_counts,
        "avg_price_by_brand": avg_price_by_brand,
        "review_sentiment": sentiment_counts,
        "social_platform_counts": platform_counts,
        "top_keywords": top_keywords,
        "model_routing": [
            {"task": "Simple / judge calls", "model": MODEL_ROUTING["simple"]["model"], "cost": "free"},
            {"task": "Complex reasoning / analysis", "model": MODEL_ROUTING["complex"]["model"], "cost": "free"},
            {"task": "Creative writing", "model": MODEL_ROUTING["creative"]["model"], "cost": "free"},
        ],
    }
