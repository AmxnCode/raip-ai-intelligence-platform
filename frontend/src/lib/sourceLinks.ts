export interface SourceLink {
  url: string;
  label: string;
}

/**
 * Only returns a link when the underlying metadata actually has a real,
 * live URL to point at. Static seed-CSV rows have no real source — this
 * returns null for those rather than fabricating a link.
 */
export function getSourceLink(metadata: Record<string, any>): SourceLink | null {
  if (!metadata) return null;

  if (metadata.link) {
    return { url: metadata.link, label: "View article ↗" };
  }
  if (metadata.url) {
    return { url: metadata.url, label: "Watch on YouTube ↗" };
  }
  if (metadata.asin) {
    const anchor = metadata.source_name === "customer_reviews_live" ? "#customerReviews" : "";
    return { url: `https://www.amazon.in/dp/${metadata.asin}${anchor}`, label: "View on Amazon ↗" };
  }
  if (metadata.keyword && metadata.source_name === "keyword_discovery_live") {
    return { url: `https://www.google.com/search?q=${encodeURIComponent(metadata.keyword)}`, label: "Search on Google ↗" };
  }
  return null;
}
