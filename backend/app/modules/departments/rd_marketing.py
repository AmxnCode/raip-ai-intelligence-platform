from app.modules.ai_gateway.gateway import AIGateway
from app.modules.rag.pipeline import RAGPipeline
from app.modules.prompt_management.manager import prompt_manager
from app.core.logging import get_logger

logger = get_logger("rd_marketing")


class RDMarketingAgent:
    def __init__(self):
        self.ai = AIGateway()
        self.rag = RAGPipeline()

    async def competitor_analysis(self, question: str, collection: str = "competitors") -> dict:
        system = prompt_manager.get_prompt("r_and_d", "competitor_analysis")
        return await self.rag.query(
            question=question,
            collection_name=collection,
            system_prompt=system,
            task_type="analysis",
        )

    async def white_space_analysis(self, question: str, collection: str = "competitors") -> dict:
        system = prompt_manager.get_prompt("r_and_d", "white_space")
        return await self.rag.query(
            question=question,
            collection_name=collection,
            system_prompt=system,
            task_type="analysis",
        )

    async def ingredient_trends(self, question: str, collections: list[str] = None) -> dict:
        collections = collections or ["competitors", "products", "reviews"]
        return await self.rag.multi_collection_query(
            question=question,
            collections=collections,
            system_prompt=prompt_manager.get_prompt("r_and_d", "system"),
        )

    async def seo_keywords(self, question: str, collection: str = "marketing_data") -> dict:
        system = prompt_manager.get_prompt("marketing", "seo_keywords")
        return await self.rag.query(
            question=question,
            collection_name=collection,
            system_prompt=system,
            task_type="creative",
        )

    async def campaign_ideas(self, question: str, collection: str = "marketing_data") -> dict:
        system = prompt_manager.get_prompt("marketing", "campaign_ideas")
        return await self.rag.query(
            question=question,
            collection_name=collection,
            system_prompt=system,
            task_type="creative",
        )

    async def trend_analysis(self, question: str, collections: list[str] = None) -> dict:
        collections = collections or ["marketing_data", "social_media", "trends"]
        return await self.rag.multi_collection_query(
            question=question,
            collections=collections,
        )
