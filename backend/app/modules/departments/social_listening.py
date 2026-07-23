from app.modules.rag.pipeline import RAGPipeline
from app.modules.prompt_management.manager import prompt_manager
from app.core.logging import get_logger

logger = get_logger("social_listening")


class SocialListeningAgent:
    def __init__(self):
        self.rag = RAGPipeline()

    async def sentiment_analysis(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["social_media", "reviews", "forums"],
            system_prompt=prompt_manager.get_prompt("social_listening", "system"),
        )

    async def brand_comparison(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["social_media", "reviews", "competitors"],
        )

    async def trending_complaints(self, question: str) -> dict:
        return await self.rag.query(
            question=question,
            collection_name="reviews",
            system_prompt="Identify trending complaints and consumer pain points. Rank by frequency and severity.",
        )
