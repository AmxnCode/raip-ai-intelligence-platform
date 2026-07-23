from app.modules.rag.pipeline import RAGPipeline
from app.modules.prompt_management.manager import prompt_manager
from app.core.logging import get_logger

logger = get_logger("sales")


class SalesAgent:
    def __init__(self):
        self.rag = RAGPipeline()

    async def sales_performance(self, question: str, collection: str = "sales_data") -> dict:
        system = prompt_manager.get_prompt("sales", "performance")
        return await self.rag.query(
            question=question,
            collection_name=collection,
            system_prompt=system,
            task_type="analysis",
        )

    async def demand_forecast(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["sales_data", "inventory", "market_trends"],
            system_prompt=prompt_manager.get_prompt("sales", "system"),
        )

    async def upsell_analysis(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["sales_data", "products", "customer_data"],
        )
