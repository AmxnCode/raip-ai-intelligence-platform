import html
import re
import httpx
from xml.etree import ElementTree
from app.core.logging import get_logger

logger = get_logger("news_collector")

_TAG_RE = re.compile(r"<[^>]+>")


def _clean_description(raw: str) -> str:
    """Google News RSS descriptions are an HTML snippet
    (`<a href="...">Title</a>&nbsp;&nbsp;<font color="...">Source</font>`),
    not plain text — strip tags and unescape entities before this goes
    anywhere near stored documents or an LLM prompt."""
    text = _TAG_RE.sub("", raw)
    return html.unescape(text).strip()


class NewsCollector:
    """Real news/mentions via Google News' public RSS feed (no auth required).

    Google's feed terms restrict this to "personal, non-commercial" use in a
    feed reader (https://news.google.com/rss). Fine for a demo/portfolio
    project; swap for a licensed news API before any commercial use.
    """

    def __init__(self):
        self.client = httpx.AsyncClient(
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
            timeout=20.0,
        )

    async def search(self, query: str, geo: str = "IN", lang: str = "en", limit: int = 20) -> list[dict]:
        params = {"q": query, "hl": f"{lang}-{geo}", "gl": geo, "ceid": f"{geo}:{lang}"}
        logger.info("news_search", query=query)
        try:
            response = await self.client.get("https://news.google.com/rss/search", params=params)
            response.raise_for_status()
        except Exception as e:
            logger.error("news_fetch_failed", error=str(e), query=query)
            return []

        try:
            root = ElementTree.fromstring(response.text)
        except ElementTree.ParseError as e:
            logger.error("news_parse_failed", error=str(e))
            return []

        items = []
        for item in root.findall(".//item")[:limit]:
            title = item.findtext("title") or ""
            link = item.findtext("link") or ""
            pub_date = item.findtext("pubDate") or ""
            source = item.findtext("source") or ""
            description = item.findtext("description") or ""
            items.append({
                "title": title,
                "link": link,
                "published": pub_date,
                "source": source,
                "description": _clean_description(description),
            })
        return items

    async def close(self):
        await self.client.aclose()


news_collector = NewsCollector()
