import httpx
from typing import Optional
from app.core.logging import get_logger

logger = get_logger("reddit_collector")

REDDIT_USER_AGENT = "raip-intelligence-platform/1.0 (research use)"


class RedditCollector:
    """Pulls real posts from Reddit's public read-only JSON endpoints (no auth required)."""

    def __init__(self):
        self.client = httpx.AsyncClient(
            headers={"User-Agent": REDDIT_USER_AGENT},
            timeout=20.0,
        )

    async def search_posts(
        self,
        query: str,
        subreddit: Optional[str] = None,
        limit: int = 25,
        sort: str = "relevance",
    ) -> list[dict]:
        if subreddit:
            url = f"https://www.reddit.com/r/{subreddit}/search.json"
            params = {"q": query, "restrict_sr": "1", "sort": sort, "limit": limit}
        else:
            url = "https://www.reddit.com/search.json"
            params = {"q": query, "sort": sort, "limit": limit}

        logger.info("reddit_search", query=query, subreddit=subreddit)
        try:
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
        except httpx.HTTPStatusError as e:
            logger.error("reddit_fetch_failed", status=e.response.status_code, query=query)
            return []
        except Exception as e:
            logger.error("reddit_fetch_failed", error=str(e), query=query)
            return []

        posts = []
        for child in data.get("data", {}).get("children", []):
            p = child.get("data", {})
            posts.append({
                "title": p.get("title", ""),
                "selftext": p.get("selftext", ""),
                "subreddit": p.get("subreddit", ""),
                "score": p.get("score", 0),
                "num_comments": p.get("num_comments", 0),
                "created_utc": p.get("created_utc"),
                "permalink": f"https://reddit.com{p.get('permalink', '')}",
                "flair": p.get("link_flair_text"),
            })
        return posts

    async def fetch_top_comments(self, permalink: str, limit: int = 10) -> list[str]:
        url = f"{permalink.rstrip('/')}.json"
        try:
            response = await self.client.get(url, params={"limit": limit, "sort": "top"})
            response.raise_for_status()
            data = response.json()
        except Exception as e:
            logger.error("reddit_comments_failed", error=str(e), permalink=permalink)
            return []

        comments = []
        if len(data) > 1:
            for child in data[1].get("data", {}).get("children", []):
                body = child.get("data", {}).get("body")
                if body:
                    comments.append(body)
        return comments[:limit]

    async def close(self):
        await self.client.aclose()


reddit_collector = RedditCollector()
