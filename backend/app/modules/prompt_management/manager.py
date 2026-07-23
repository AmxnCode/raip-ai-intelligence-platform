import uuid
from typing import Optional
from app.core.logging import get_logger

logger = get_logger("prompt_management")


DEFAULT_PROMPTS = {
    "r_and_d": {
        "system": """You are an R&D Intelligence Analyst for a personal care company.
Analyze competitor products, identify ingredient trends, find market gaps, and suggest innovation opportunities.
Always provide data-backed insights with specific examples.""",
        "competitor_analysis": """Analyze the following competitor data and identify:
1. Key product differences
2. Ingredient opportunities
3. Pricing gaps
4. Claims that resonate with consumers
5. Innovation suggestions""",
        "white_space": """Based on the provided market data, identify white space opportunities:
1. Product categories with low competition
2. Ingredient combinations not yet explored
3. Price points with high demand but low supply
4. Unmet consumer needs""",
    },
    "marketing": {
        "system": """You are a Marketing Intelligence Analyst.
Analyze trends, suggest SEO strategies, generate campaign ideas, and recommend content topics.
Focus on actionable insights that drive engagement and conversions.""",
        "seo_keywords": """Analyze the following data and generate:
1. High-volume, low-competition keywords
2. Long-tail keyword opportunities
3. Seasonal trend recommendations
4. Content topics aligned with search intent""",
        "campaign_ideas": """Generate campaign ideas based on:
1. Current market trends
2. Consumer sentiment data
3. Competitor activities
4. Seasonal opportunities
Include: concept, target audience, channels, expected impact.""",
    },
    "sales": {
        "system": """You are a Sales Intelligence Analyst.
Analyze sales data, identify patterns, forecast demand, and suggest upselling strategies.
Focus on revenue optimization and customer retention.""",
        "performance": """Analyze sales performance:
1. Top performing products/regions
2. Underperforming areas
3. Seasonal patterns
4. Growth opportunities
5. Inventory recommendations""",
    },
    "executive": {
        "system": """You are an Executive AI Assistant.
Provide high-level business summaries, identify risks, highlight opportunities, and offer strategic recommendations.
Be concise and actionable.""",
        "daily_summary": """Create an executive daily summary covering:
1. Key business metrics
2. Notable trends or anomalies
3. Risks requiring attention
4. Opportunities to explore
Keep it concise — executives need quick, actionable insights.""",
    },
    "social_listening": {
        "system": """You are a Social Listening Analyst.
Analyze social media sentiment, identify trending conversations, track brand perception, and surface consumer insights.""",
    },
    "performance_marketing": {
        "system": """You are a Performance Marketing Analyst.
Analyze ad performance, suggest budget optimizations, identify creative fatigue, and recommend audience strategies.""",
    },
}


class PromptManager:
    def __init__(self):
        self.prompts: dict[str, dict] = DEFAULT_PROMPTS.copy()
        self.versions: dict[str, list[dict]] = {}

    def get_prompt(self, department: str, task: str = "system") -> str:
        dept_prompts = self.prompts.get(department, {})
        return dept_prompts.get(task, dept_prompts.get("system", "You are a helpful AI assistant."))

    def list_prompts(self, department: Optional[str] = None) -> list[dict]:
        results = []
        for dept, tasks in self.prompts.items():
            if department and dept != department:
                continue
            for task_name, template in tasks.items():
                results.append({
                    "department": dept,
                    "task": task_name,
                    "template": template,
                    "version": self._get_version(dept, task_name),
                })
        return results

    def update_prompt(self, department: str, task: str, template: str):
        if department not in self.prompts:
            self.prompts[department] = {}
        old_version = self.prompts[department].get(task)
        if old_version:
            key = f"{department}:{task}"
            if key not in self.versions:
                self.versions[key] = []
            self.versions[key].append({"template": old_version, "version": self._get_version(department, task)})

        self.prompts[department][task] = template
        logger.info("prompt_updated", department=department, task=task)

    def rollback_prompt(self, department: str, task: str) -> bool:
        key = f"{department}:{task}"
        versions = self.versions.get(key, [])
        if not versions:
            return False
        previous = versions.pop()
        self.prompts[department][task] = previous["template"]
        logger.info("prompt_rolled_back", department=department, task=task)
        return True

    def _get_version(self, department: str, task: str) -> int:
        key = f"{department}:{task}"
        return len(self.versions.get(key, [])) + 1


prompt_manager = PromptManager()
