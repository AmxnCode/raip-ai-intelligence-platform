import pandas as pd
import uuid
import os
from app.modules.vector_store.faiss_store import faiss_store
from app.modules.vector_store.chroma_store import vector_store
from app.core.logging import get_logger

logger = get_logger("seed")


class DemoSeeder:
    def __init__(self):
        self.sample_dir = os.path.join(os.path.dirname(__file__), "..", "..", "sample_data")

    async def seed_all(self) -> dict:
        results = {}

        competitors = await self._seed_competitors()
        results["competitors"] = competitors

        reviews = await self._seed_reviews()
        results["reviews"] = reviews

        seo = await self._seed_seo_keywords()
        results["seo_keywords"] = seo

        social = await self._seed_social_media()
        results["social_media"] = social

        logger.info("seeding_complete", results=results)
        return results

    async def _seed_competitors(self) -> dict:
        path = os.path.join(self.sample_dir, "competitor_products.csv")
        if not os.path.exists(path):
            return {"error": "file not found"}

        df = pd.read_csv(path)
        documents = []
        metadatas = []

        for _, row in df.iterrows():
            doc = (
                f"Brand: {row['brand']}\n"
                f"Product: {row['product_name']}\n"
                f"Category: {row['category']}\n"
                f"Price: ₹{row['price_inr']}\n"
                f"Ingredients: {row['ingredients']}\n"
                f"Claims: {row['claims']}\n"
                f"Rating: {row['rating']}/5 ({row['reviews_count']} reviews)\n"
                f"Available on: {row['availability']}"
            )
            documents.append(doc)
            metadatas.append({
                "source_name": "competitor_products",
                "brand": row["brand"],
                "category": row["category"],
                "price": float(row["price_inr"]),
            })

        ids = [str(uuid.uuid4()) for _ in documents]

        await vector_store.delete_by_metadata("competitors", where={"source_name": "competitor_products"})
        await vector_store.add_documents(
            collection_name="competitors",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        await faiss_store.add_documents(
            collection_name="competitors",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        return {"rows": len(df), "chunks": len(documents), "collection": "competitors"}

    async def _seed_reviews(self) -> dict:
        path = os.path.join(self.sample_dir, "customer_reviews.csv")
        if not os.path.exists(path):
            return {"error": "file not found"}

        df = pd.read_csv(path)
        documents = []
        metadatas = []

        for _, row in df.iterrows():
            doc = (
                f"Brand: {row['brand']}\n"
                f"Product: {row['product_name']}\n"
                f"Review: {row['review_text']}\n"
                f"Rating: {row['rating']}/5\n"
                f"Platform: {row['platform']}"
            )
            documents.append(doc)
            metadatas.append({
                "source_name": "customer_reviews",
                "brand": row["brand"],
                "product_name": row["product_name"],
                "sentiment": row["sentiment"],
                "platform": row["platform"],
                "rating": float(row["rating"]),
            })

        ids = [str(uuid.uuid4()) for _ in documents]

        await vector_store.delete_by_metadata("reviews", where={"source_name": "customer_reviews"})
        await vector_store.add_documents(
            collection_name="reviews",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        await faiss_store.add_documents(
            collection_name="reviews",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        return {"rows": len(df), "chunks": len(documents), "collection": "reviews"}

    async def _seed_seo_keywords(self) -> dict:
        path = os.path.join(self.sample_dir, "seo_keywords.csv")
        if not os.path.exists(path):
            return {"error": "file not found"}

        df = pd.read_csv(path)
        documents = []
        metadatas = []

        for _, row in df.iterrows():
            doc = (
                f"Keyword: {row['keyword']}\n"
                f"Search Volume: {row['search_volume']}\n"
                f"Trend: {row['trend']}\n"
                f"CPC: ₹{row['cpc']}\n"
                f"Competition: {row['competition']}\n"
                f"Category: {row['category']}"
            )
            documents.append(doc)
            metadatas.append({
                "source_name": "seo_keywords",
                "keyword": row["keyword"],
                "category": row["category"],
                "trend": row["trend"],
                "volume": int(row["search_volume"]),
                "cpc": float(row["cpc"]),
                "competition": row["competition"],
            })

        ids = [str(uuid.uuid4()) for _ in documents]

        await vector_store.delete_by_metadata("marketing_data", where={"source_name": "seo_keywords"})
        await vector_store.add_documents(
            collection_name="marketing_data",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        return {"rows": len(df), "collection": "marketing_data"}

    async def _seed_social_media(self) -> dict:
        path = os.path.join(self.sample_dir, "social_media.csv")
        if not os.path.exists(path):
            return {"error": "file not found"}

        df = pd.read_csv(path)
        documents = []
        metadatas = []

        for _, row in df.iterrows():
            doc = (
                f"Platform: {row['platform']}\n"
                f"Type: {row['post_type']}\n"
                f"Content: {row['content_summary']}\n"
                f"Engagement: {row['likes']} likes, {row['comments']} comments, {row['shares']} shares\n"
                f"Sentiment: {row['sentiment']}\n"
                f"Related Brand: {row['brand']}"
            )
            documents.append(doc)
            metadatas.append({
                "source_name": "social_media",
                "platform": row["platform"],
                "post_type": row["post_type"],
                "likes": int(row["likes"]),
                "comments": int(row["comments"]),
                "shares": int(row["shares"]),
                "sentiment": row["sentiment"],
                "brand": row["brand"],
            })

        ids = [str(uuid.uuid4()) for _ in documents]

        await vector_store.delete_by_metadata("social_media", where={"source_name": "social_media"})
        await vector_store.add_documents(
            collection_name="social_media",
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )

        return {"rows": len(df), "collection": "social_media"}


seeder = DemoSeeder()
