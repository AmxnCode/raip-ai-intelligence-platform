from app.modules.rag.pipeline import RAGPipeline
from app.modules.prompt_management.manager import prompt_manager
from app.core.logging import get_logger

logger = get_logger("executive")


class ExecutiveAgent:
    def __init__(self):
        self.rag = RAGPipeline()

    async def daily_summary(self, collections: list[str] = None) -> dict:
        collections = collections or ["sales_data", "marketing_data", "products"]
        system = prompt_manager.get_prompt("executive", "daily_summary")
        return await self.rag.multi_collection_query(
            question="Provide today's executive business summary with key metrics, risks, and opportunities.",
            collections=collections,
            system_prompt=system,
        )

    async def business_analysis(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["sales_data", "marketing_data", "products", "financial_data"],
            system_prompt=prompt_manager.get_prompt("executive", "system"),
        )

    async def risk_assessment(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["sales_data", "market_trends", "competitors"],
        )
