import httpx
from app.core.logging import get_logger

logger = get_logger("keyword_discovery")

# Real-time "what people are actually typing right now" — Google's public
# autocomplete endpoint. No API key, no volume numbers (that's proprietary,
# paid data — SEMrush/Ahrefs/Keyword Planner), but genuinely live query
# discovery, which is the input a real SEO/content brief starts from.
AUTOCOMPLETE_URL = "https://www.google.com/complete/search"


class KeywordDiscovery:
    def __init__(self):
        self.client = httpx.AsyncClient(headers={"User-Agent": "Mozilla/5.0"}, timeout=15.0)

    async def discover(self, seed_phrase: str, max_results: int = 10) -> list[dict]:
        logger.info("keyword_discovery", seed=seed_phrase)
        try:
            response = await self.client.get(
                AUTOCOMPLETE_URL,
                params={"client": "firefox", "q": seed_phrase},
            )
            response.raise_for_status()
            data = response.json()
        except Exception as e:
            logger.error("keyword_discovery_failed", seed=seed_phrase, error=str(e))
            return []

        suggestions = data[1] if len(data) > 1 else []
        return [
            {"keyword": s, "seed_phrase": seed_phrase}
            for s in suggestions[:max_results]
            if isinstance(s, str)
        ]

    async def close(self):
        await self.client.aclose()


keyword_discovery = KeywordDiscovery()
