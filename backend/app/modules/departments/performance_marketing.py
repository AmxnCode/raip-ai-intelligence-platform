from app.modules.rag.pipeline import RAGPipeline
from app.modules.prompt_management.manager import prompt_manager
from app.core.logging import get_logger

logger = get_logger("perf_marketing")


class PerformanceMarketingAgent:
    def __init__(self):
        self.rag = RAGPipeline()

    async def ad_performance(self, question: str) -> dict:
        return await self.rag.multi_collection_query(
            question=question,
            collections=["ads_data", "analytics", "campaigns"],
            system_prompt=prompt_manager.get_prompt("performance_marketing", "system"),
        )

    async def budget_optimization(self, question: str) -> dict:
        return await self.rag.query(
            question=question,
            collection_name="ads_data",
            system_prompt="Analyze ad spend efficiency and recommend budget reallocation for maximum ROI.",
            task_type="analysis",
        )

    async def creative_analysis(self, question: str) -> dict:
        return await self.rag.query(
            question=question,
            collection_name="campaigns",
            system_prompt="Identify creative fatigue patterns and suggest fresh creative directions.",
        )
