from playwright.async_api import async_playwright
from app.core.logging import get_logger

logger = get_logger("scraper")

DESKTOP_USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)


class WebScraper:
    """Real-time Amazon.in / YouTube data via a headless browser.

    Best-effort: these sites actively fight automated traffic, so failures
    (timeouts, layout changes, empty results) are expected occasionally.
    No proxy rotation or anti-bot evasion is used here on purpose.
    """

    async def scrape_amazon_search(self, query: str, max_results: int = 10) -> list[dict]:
        logger.info("scraping_amazon", query=query)
        url = f"https://www.amazon.in/s?k={query.replace(' ', '+')}"
        products: list[dict] = []
        try:
            async with async_playwright() as p:
                browser = await p.chromium.launch(headless=True)
                page = await browser.new_page(user_agent=DESKTOP_USER_AGENT)
                await page.goto(url, timeout=30000, wait_until="domcontentloaded")
                products = await page.eval_on_selector_all(
                    'div[data-component-type="s-search-result"]',
                    """(cards, max) => cards.slice(0, max).map(el => {
                        const clean = t => (t || '').replace(/^Sponsored Ad - /, '').trim();
                        const priceWhole = el.querySelector('.a-price-whole')?.textContent?.trim();
                        return {
                            asin: el.getAttribute('data-asin') || '',
                            name: clean(el.querySelector('img.s-image')?.getAttribute('alt')),
                            price: priceWhole ? parseInt(priceWhole.replace(/[^0-9]/g, ''), 10) : null,
                            rating: el.querySelector('.a-icon-alt')?.textContent?.trim() || null,
                            review_count: el.querySelector('a[href*="customerReviews"] span')?.textContent?.trim() || null,
                        };
                    })""",
                    max_results,
                )
                await browser.close()
        except Exception as e:
            logger.error("scrape_failed", url=url, error=str(e))
            return []

        for p_ in products:
            p_["source"] = "amazon_in"
        return [p_ for p_ in products if p_.get("name")]

    async def scrape_amazon_reviews(self, asin: str, product_name: str = "", max_results: int = 8) -> list[dict]:
        """Real review snippets from an Amazon product page (no login needed —
        the dedicated /product-reviews/ page requires sign-in, but the product
        detail page itself shows a handful of top reviews)."""
        logger.info("scraping_amazon_reviews", asin=asin)
        url = f"https://www.amazon.in/dp/{asin}"
        reviews: list[dict] = []
        try:
            async with async_playwright() as p:
                browser = await p.chromium.launch(headless=True)
                page = await browser.new_page(user_agent=DESKTOP_USER_AGENT)
                await page.goto(url, timeout=30000, wait_until="domcontentloaded")
                reviews = await page.eval_on_selector_all(
                    'div[data-hook="review"]',
                    """(cards, max) => cards.slice(0, max).map(el => ({
                        review_id: el.id || '',
                        author: el.querySelector('.a-profile-name')?.textContent?.trim() || null,
                        rating: el.querySelector('i[data-hook="review-star-rating"] span')?.textContent?.trim() || null,
                        title: el.querySelector('h5[data-hook="reviewTitle"]')?.innerText?.trim() || null,
                        body: el.querySelector('[data-hook="reviewText"]')?.innerText?.trim() || null,
                        date: el.querySelector('[data-hook="review-date"]')?.textContent?.trim() || null,
                    }))""",
                    max_results,
                )
                await browser.close()
        except Exception as e:
            logger.error("scrape_failed", url=url, error=str(e))
            return []

        for r in reviews:
            r["asin"] = asin
            r["product_name"] = product_name
            r["source"] = "amazon_in"
        return [r for r in reviews if r.get("body")]

    async def scrape_youtube_search(self, query: str, max_results: int = 8) -> list[dict]:
        logger.info("scraping_youtube", query=query)
        url = f"https://www.youtube.com/results?search_query={query.replace(' ', '+')}"
        videos: list[dict] = []
        try:
            async with async_playwright() as p:
                browser = await p.chromium.launch(headless=True)
                page = await browser.new_page(user_agent=DESKTOP_USER_AGENT)
                await page.goto(url, timeout=30000, wait_until="domcontentloaded")
                await page.wait_for_timeout(1500)
                videos = await page.eval_on_selector_all(
                    "ytd-video-renderer",
                    """(cards, max) => cards.slice(0, max).map(el => ({
                        title: el.querySelector('#video-title')?.textContent?.trim() || null,
                        channel: el.querySelector('#channel-name #text')?.textContent?.trim()
                            || el.querySelector('ytd-channel-name #text')?.textContent?.trim() || null,
                        meta: el.querySelector('#metadata-line')?.textContent?.replace(/\\s+/g, ' ').trim() || null,
                        url: el.querySelector('#video-title')?.getAttribute('href') || null,
                    }))""",
                    max_results,
                )
                await browser.close()
        except Exception as e:
            logger.error("scrape_failed", url=url, error=str(e))
            return []

        for v in videos:
            if v.get("url"):
                v["url"] = f"https://www.youtube.com{v['url'].split('&pp=')[0]}"
            v["source"] = "youtube"
        return [v for v in videos if v.get("title") and v.get("url")]

    async def search_ingredient_info(self, ingredient: str) -> dict:
        prompt = f"""Search for information about the skincare ingredient: {ingredient}.
Provide: safety rating, benefits, concerns, common usage percentages, and whether it's trending."""
        return {"ingredient": ingredient, "query": prompt}


scraper = WebScraper()
