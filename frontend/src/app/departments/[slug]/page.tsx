"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import PaginatedTable from "@/components/PaginatedTable";
import Markdown from "@/components/Markdown";
import { getSourceLink } from "@/lib/sourceLinks";
import { authFetch } from "@/lib/api";

function LinkCell({ metadata }: { metadata: Record<string, any> }) {
  const link = getSourceLink(metadata);
  if (!link) return <span className="text-ink-muted">—</span>;
  return (
    <a href={link.url} target="_blank" rel="noreferrer" className="text-brand hover:underline whitespace-nowrap">
      {link.label}
    </a>
  );
}

const BRAND = "#c8ff00";
const TOOLTIP_STYLE = { background: "#18191b", border: "1px solid #363a3f", borderRadius: "10px" };
const AXIS_TICK = { fill: "#777b84", fontSize: 11 };
const SENTIMENT_COLORS: Record<string, string> = { positive: "#00bf6f", neutral: "#e5a000", negative: "#ff2d55" };

interface DashboardStats {
  collection_counts: { competitors: number; reviews: number; seo_keywords: number; social_posts: number };
  brand_product_counts: Record<string, number>;
  avg_price_by_brand: Record<string, number>;
  review_sentiment: Record<string, number>;
  social_platform_counts: Record<string, number>;
  top_keywords: { keyword: string; volume: number }[];
}

interface ActionConfig {
  key: string;
  label: string;
  endpoint: string;
  needsQuestion: boolean;
  suggestions: string[];
}

interface DeptConfig {
  name: string;
  icon: string;
  actions: ActionConfig[];
}

const DEPARTMENTS: Record<string, DeptConfig> = {
  rd: {
    name: "R&D Intelligence",
    icon: "🔬",
    actions: [
      {
        key: "competitor-analysis",
        label: "Competitor Analysis",
        endpoint: "/api/v1/rd/competitor-analysis",
        needsQuestion: true,
        suggestions: [
          "Which competitors are below ₹399 in the cleanser category?",
          "How does Re'equil's ingredient list compare to Minimalist?",
        ],
      },
      {
        key: "white-space",
        label: "White Space Finder",
        endpoint: "/api/v1/rd/white-space",
        needsQuestion: true,
        suggestions: [
          "What white space opportunities exist in hairfall shampoo?",
          "What ingredient trends are emerging in the skincare market?",
        ],
      },
    ],
  },
  marketing: {
    name: "Marketing Intelligence",
    icon: "📣",
    actions: [
      {
        key: "seo-keywords",
        label: "SEO Keywords",
        endpoint: "/api/v1/marketing/seo-keywords",
        needsQuestion: true,
        suggestions: ["What are the top SEO keywords for hair care products?"],
      },
      {
        key: "campaign-ideas",
        label: "Campaign Ideas",
        endpoint: "/api/v1/marketing/campaign-ideas",
        needsQuestion: true,
        suggestions: ["Generate 5 campaign ideas for a summer product launch"],
      },
    ],
  },
  sales: {
    name: "Sales Intelligence",
    icon: "📊",
    actions: [
      {
        key: "performance",
        label: "Sales Performance",
        endpoint: "/api/v1/sales/performance",
        needsQuestion: true,
        suggestions: ["Which products are top performers this quarter?"],
      },
    ],
  },
  executive: {
    name: "Executive AI",
    icon: "👔",
    actions: [
      {
        key: "summary",
        label: "Daily Business Summary",
        endpoint: "/api/v1/executive/summary",
        needsQuestion: false,
        suggestions: [],
      },
    ],
  },
  social: {
    name: "Social Listening",
    icon: "💬",
    actions: [
      {
        key: "sentiment",
        label: "Sentiment Analysis",
        endpoint: "/api/v1/social/sentiment",
        needsQuestion: true,
        suggestions: [
          "What is the sentiment around our brand this week?",
          "What are the most common customer complaints?",
        ],
      },
    ],
  },
};

export default function DepartmentPage() {
  const params = useParams<{ slug: string }>();
  const dept = DEPARTMENTS[params.slug];

  const [activeKey, setActiveKey] = useState(dept?.actions[0]?.key || "");
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    authFetch("/api/v1/dashboard/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  if (!dept) {
    return (
      <div className="text-ink-secondary">
        Unknown department &quot;{params.slug}&quot;.
      </div>
    );
  }

  const action = dept.actions.find((a) => a.key === activeKey) || dept.actions[0];

  const run = async (q?: string) => {
    setLoading(true);
    setResult(null);
    try {
      const url = action.needsQuestion
        ? `${action.endpoint}?q=${encodeURIComponent(q ?? question)}`
        : action.endpoint;
      const res = await authFetch(url, { method: "GET" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const detail = typeof body?.detail === "string" && body.detail.trim() ? body.detail : null;
        setResult({
          error: detail
            ? `Request failed (${res.status}): ${detail}`
            : `Request failed (${res.status}). The free-tier model may be temporarily overloaded — try again in a moment.`,
        });
      } else {
        setResult(await res.json());
      }
    } catch {
      setResult({ error: "Failed to reach backend" });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-ink-primary flex items-center gap-3">
        <span>{dept.icon}</span> {dept.name}
      </h1>

      <DepartmentHowItWorks slug={params.slug} />

      <DepartmentAnalytics slug={params.slug} stats={stats} />

      {dept.actions.length > 1 && (
        <div className="flex gap-2">
          {dept.actions.map((a) => (
            <button
              key={a.key}
              onClick={() => { setActiveKey(a.key); setResult(null); }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                a.key === action.key ? "bg-brand text-black" : "bg-page text-ink-secondary hover:bg-surface2"
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}

      <div className="bg-surface border border-border-hairline rounded-lg p-6 space-y-4">
        {action.needsQuestion ? (
          <>
            {action.suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {action.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => { setQuestion(s); run(s); }}
                    className="text-xs px-3 py-1.5 bg-page hover:bg-surface2 text-ink-secondary rounded-full"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-4">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Ask ${dept.name}...`}
                className="flex-1 bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-3 resize-none"
                rows={2}
              />
            </div>
            <button
              onClick={() => run()}
              disabled={loading || !question.trim()}
              className="bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black px-6 py-2 rounded-md font-medium transition-colors"
            >
              {loading ? "Analyzing..." : action.label}
            </button>
          </>
        ) : (
          <button
            onClick={() => run()}
            disabled={loading}
            className="bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black px-6 py-2 rounded-md font-medium transition-colors"
          >
            {loading ? "Generating..." : `Generate ${action.label}`}
          </button>
        )}
      </div>

      {result?.error && (
        <div className="bg-red-950 border border-red-800 rounded-lg p-3 text-sm text-red-300">{result.error}</div>
      )}

      {result && !result.error && (
        <div className="space-y-4">
          <div className="bg-surface border border-border-hairline rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink-primary mb-4">Answer</h2>
            <Markdown>{result.answer}</Markdown>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-surface border border-border-hairline rounded-lg p-4">
              <p className="text-sm text-ink-secondary">Model</p>
              <p className="text-ink-primary font-medium">{result.model_used}</p>
            </div>
            <div className="bg-surface border border-border-hairline rounded-lg p-4">
              <p className="text-sm text-ink-secondary">Tokens</p>
              <p className="text-ink-primary font-medium">{result.tokens?.total ?? "—"}</p>
            </div>
            <div className="bg-surface border border-border-hairline rounded-lg p-4">
              <p className="text-sm text-ink-secondary">Cost</p>
              <p className="text-ink-primary font-medium">${(result.cost ?? 0).toFixed(6)}</p>
            </div>
          </div>

          {result.sources?.length > 0 && (
            <div className="bg-surface border border-border-hairline rounded-lg p-6">
              <h2 className="text-lg font-semibold text-ink-primary mb-4">Sources ({result.sources.length})</h2>
              <div className="space-y-2">
                {result.sources.map((s: any, i: number) => {
                  const link = getSourceLink(s.metadata || {});
                  return (
                    <div key={i} className="p-3 bg-page rounded-md">
                      <p className="text-sm text-ink-secondary whitespace-pre-wrap">{s.content}</p>
                      <div className="flex items-center gap-3 mt-1">
                        {s.metadata?.source_name && (
                          <p className="text-xs text-ink-muted">Source: {s.metadata.source_name}</p>
                        )}
                        {link && (
                          <a href={link.url} target="_blank" rel="noreferrer" className="text-xs text-brand hover:underline">
                            {link.label}
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {result.sources?.length === 0 && (
            <div className="bg-yellow-950 border border-yellow-800 rounded-lg p-3 text-sm text-yellow-300">
              No sources matched — this department&apos;s collection may be empty. Try Load Sample Data on the
              Dashboard or collect live data first.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-6">
      <h2 className="text-lg font-semibold text-ink-primary mb-4">{title}</h2>
      {children}
    </div>
  );
}

function DepartmentAnalytics({ slug, stats }: { slug: string; stats: DashboardStats | null }) {
  const [reviewSentiment, setReviewSentiment] = useState("");
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [refreshAllResult, setRefreshAllResult] = useState<any>(null);

  const handleRefreshAll = async () => {
    setRefreshingAll(true);
    setRefreshAllResult(null);
    try {
      const res = await authFetch("/api/v1/collect/all/auto", { method: "POST" });
      setRefreshAllResult(res.ok ? await res.json() : { message: `Refresh failed (${res.status})` });
    } catch {
      setRefreshAllResult({ message: "Refresh failed — is the backend running?" });
    }
    setRefreshingAll(false);
  };

  if (!stats) return null;

  if (slug === "rd") {
    const brandData = Object.entries(stats.brand_product_counts).map(([brand, products]) => ({ brand, products }));
    const priceData = Object.entries(stats.avg_price_by_brand).map(([brand, price]) => ({ brand, price }));
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <ChartCard title="Competitor Product Count (live)">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={brandData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" vertical={false} />
                <XAxis dataKey="brand" tick={AXIS_TICK} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis tick={AXIS_TICK} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
                <Bar dataKey="products" fill={BRAND} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Average Price by Brand (₹, live)">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={priceData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" horizontal={false} />
                <XAxis type="number" tick={AXIS_TICK} />
                <YAxis dataKey="brand" type="category" tick={AXIS_TICK} width={90} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
                <Bar dataKey="price" fill={BRAND} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <PaginatedTable
          title="All Competitor Products (formulation & pricing research)"
          collection="competitors"
          filters={{ source_name: "competitor_products,amazon_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/amazon/auto"
          source="Static reference CSV (full ingredient lists + claims) + live Amazon.in category sweeps (rotates across product categories — serum, shampoo, sunscreen, moisturiser — not just brand-name searches, since R&D needs the whole competitive category)"
          columns={[
            { key: "brand", label: "Brand" },
            { key: "id", label: "Product / Ingredients", render: (_v, row) => {
                const m = row.content.match(/Product:\s*(.*)/);
                return m ? m[1] : row.content;
              } },
            { key: "category", label: "Category" },
            { key: "price", label: "Price (₹)" },
            { key: "rating", label: "Rating" },
            { key: "review_count", label: "Reviews", render: (v) => v?.toLocaleString() ?? "—" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />
      </div>
    );
  }

  if (slug === "marketing") {
    return (
      <div className="space-y-6">
        <ChartCard title="Top SEO Keywords by Search Volume (live)">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={stats.top_keywords} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" horizontal={false} />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis dataKey="keyword" type="category" tick={{ ...AXIS_TICK, fontSize: 10 }} width={160} />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
              <Bar dataKey="volume" fill={BRAND} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <PaginatedTable
          title="All SEO Keywords"
          collection="marketing_data"
          filters={{ source_name: "seo_keywords,keyword_discovery_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/keywords/auto"
          source="Static reference CSV (search volume/CPC/competition) + live Google Autocomplete discovery (rotates a different seed phrase each refresh — real volume data isn't available without a paid SEO API, but the discovered terms are genuinely live)"
          columns={[
            { key: "keyword", label: "Keyword" },
            { key: "category", label: "Category" },
            { key: "volume", label: "Search Volume", render: (v) => v?.toLocaleString() ?? "—" },
            { key: "trend", label: "Trend" },
            { key: "cpc", label: "CPC (₹)" },
            { key: "competition", label: "Competition" },
            { key: "seed_phrase", label: "Discovered From" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />

        <PaginatedTable
          title="Competitor & Brand News Mentions"
          collection="marketing_data"
          filters={{ source_name: "google_news_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/news/auto"
          source="Live — Google News RSS, rotating through brand/competitor search terms (Re'equil, Mamaearth, Minimalist, Cetaphil, etc.) each refresh"
          columns={[
            { key: "id", label: "Headline", render: (_v, row) => row.content.split("\n")[0].replace(/^Headline:\s*/, "") },
            { key: "source_pub", label: "Source" },
            { key: "published", label: "Published" },
            { key: "query", label: "Found Via" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />

        <div className="bg-surface border border-border-hairline rounded-lg p-4 flex items-center gap-3">
          <p className="text-sm text-ink-primary font-medium">Voice of Customer — filter reviews by sentiment</p>
          <select
            value={reviewSentiment}
            onChange={(e) => setReviewSentiment(e.target.value)}
            className="bg-page text-ink-primary border border-border-hairline rounded-md px-3 py-1.5 text-sm"
          >
            <option value="">All</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
          </select>
          <span className="text-xs text-ink-muted">
            (only applies to the static seed reviews — live-scraped reviews aren&apos;t sentiment-labeled)
          </span>
        </div>

        <PaginatedTable
          title="Customer Reviews (for messaging & ad copy mining)"
          collection="reviews"
          filters={{ source_name: "customer_reviews,customer_reviews_live", ...(reviewSentiment ? { sentiment: reviewSentiment } : {}) }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/reviews/auto"
          source="Static reference CSV (sentiment-labeled) + live Amazon.in review scraping (picks a random product query each refresh, then pulls real reviews from the product page — not sentiment-labeled)"
          columns={[
            { key: "brand", label: "Brand" },
            { key: "product_name", label: "Product" },
            { key: "id", label: "Review", render: (_v, row) => {
                const match = row.content.match(/Review:\s*([\s\S]*?)\nRating:/);
                return match ? match[1] : row.content;
              } },
            { key: "rating", label: "Rating" },
            { key: "sentiment", label: "Sentiment" },
            { key: "platform", label: "Platform" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />

        <PaginatedTable
          title="Social Posts & Video Mentions (content performance)"
          collection="social_media"
          filters={{ source_name: "social_media,youtube_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/youtube/auto"
          source="Static reference CSV (Instagram/Reddit/Twitter, with engagement + sentiment) + live YouTube search scraping (rotates brand/competitor review queries each refresh)"
          columns={[
            { key: "platform", label: "Platform" },
            { key: "post_type", label: "Type" },
            { key: "channel", label: "Channel" },
            { key: "id", label: "Content", render: (_v, row) => {
                const match = row.content.match(/Content:\s*([\s\S]*?)\nEngagement:/);
                if (match) return match[1];
                const titleMatch = row.content.match(/Title:\s*(.*)/);
                return titleMatch ? titleMatch[1] : row.content;
              } },
            { key: "likes", label: "Likes" },
            { key: "comments", label: "Comments" },
            { key: "shares", label: "Shares" },
            { key: "sentiment", label: "Sentiment" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />
      </div>
    );
  }

  if (slug === "social") {
    const sentimentData = Object.entries(stats.review_sentiment).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      color: SENTIMENT_COLORS[name] || "#777b84",
    }));
    const platformData = Object.entries(stats.social_platform_counts).map(([platform, posts]) => ({ platform, posts }));
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <ChartCard title="Review Sentiment (live)">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={sentimentData} cx="50%" cy="50%" outerRadius={75} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                  {sentimentData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="#18191b" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Posts by Platform (live)">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={platformData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" vertical={false} />
                <XAxis dataKey="platform" tick={AXIS_TICK} />
                <YAxis tick={AXIS_TICK} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
                <Bar dataKey="posts" fill={BRAND} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <PaginatedTable
          title="Complaint Watch — Negative Reviews First"
          collection="reviews"
          filters={{ source_name: "customer_reviews,customer_reviews_live", sentiment: "negative" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/reviews/auto"
          source="Static reference CSV (sentiment-labeled, filtered to negative) + live Amazon.in review scraping (not sentiment-labeled — new live reviews won't appear here until manually sentiment-checked; this filter only catches the pre-labeled static set for now)"
          columns={[
            { key: "brand", label: "Brand" },
            { key: "product_name", label: "Product" },
            { key: "id", label: "Complaint", render: (_v, row) => {
                const match = row.content.match(/Review:\s*([\s\S]*?)\nRating:/);
                return match ? match[1] : row.content;
              } },
            { key: "rating", label: "Rating" },
            { key: "platform", label: "Platform" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />

        <PaginatedTable
          title="All Conversations — Social Posts & Video Mentions"
          collection="social_media"
          filters={{ source_name: "social_media,youtube_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/youtube/auto"
          source="Static reference CSV (Instagram/Reddit/Twitter, engagement + sentiment) + live YouTube search (rotates brand/competitor review queries each refresh)"
          columns={[
            { key: "platform", label: "Platform" },
            { key: "channel", label: "Channel" },
            { key: "id", label: "Content", render: (_v, row) => {
                const match = row.content.match(/Content:\s*([\s\S]*?)\nEngagement:/);
                if (match) return match[1];
                const titleMatch = row.content.match(/Title:\s*(.*)/);
                return titleMatch ? titleMatch[1] : row.content;
              } },
            { key: "sentiment", label: "Sentiment" },
            { key: "likes", label: "Likes" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />
      </div>
    );
  }

  if (slug === "executive") {
    const tiles = [
      { label: "Competitor Products", value: stats.collection_counts.competitors },
      { label: "Customer Reviews", value: stats.collection_counts.reviews },
      { label: "SEO Keywords", value: stats.collection_counts.seo_keywords },
      { label: "Social Posts", value: stats.collection_counts.social_posts },
    ];
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          {tiles.map((t) => (
            <div key={t.label} className="bg-surface border border-border-hairline rounded-lg p-5">
              <p className="text-sm text-ink-secondary">{t.label}</p>
              <p className="text-3xl font-bold mt-2 text-ink-primary">{t.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-ink-primary">Refresh every live source before your briefing</p>
              <p className="text-xs text-ink-muted mt-0.5">
                One click instead of visiting R&D, Marketing, and Social separately — pulls fresh Amazon listings,
                news, keyword trends, YouTube mentions, and reviews, all deduped against what&apos;s already stored.
              </p>
            </div>
            <button
              onClick={handleRefreshAll}
              disabled={refreshingAll}
              className="bg-brand hover:opacity-90 disabled:bg-page disabled:text-ink-muted text-black px-4 py-2 rounded-md text-sm font-medium transition-opacity whitespace-nowrap"
            >
              {refreshingAll ? "Refreshing everything..." : "↻ Refresh All Live Sources"}
            </button>
          </div>

          {refreshAllResult && (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-ink-primary font-medium">{refreshAllResult.message}</p>
              {refreshAllResult.sources && (
                <div className="grid grid-cols-5 gap-3">
                  {Object.entries(refreshAllResult.sources).map(([name, r]: [string, any]) => (
                    <div key={name} className="bg-page border border-border-hairline rounded-md p-3">
                      <p className="text-xs text-ink-muted capitalize">{name.replace("_", " ")}</p>
                      <p className="text-lg font-bold text-ink-primary">{r.new_items ?? 0}</p>
                      <p className="text-[10px] text-ink-muted">new</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (slug === "sales") {
    return (
      <div className="space-y-6">
        <div className="bg-status-warning/10 border border-status-warning/40 rounded-lg p-4 text-sm text-status-warning">
          No real sales/revenue data is connected — that&apos;s internal business data (POS, order history), not
          something scrapeable from the web. Upload it via Data Upload to power real sales analysis. Until then,
          the table below uses Amazon review count as a <span className="font-medium">proxy for order volume</span> —
          a real, commonly-used analyst technique (more reviews ≈ more units sold), but it is an estimate, not
          actual sales figures.
        </div>

        <PaginatedTable
          title="Market Demand Proxy — Competitor Products by Review Volume"
          collection="competitors"
          filters={{ source_name: "competitor_products,amazon_live" }}
          pageSize={10}
          refreshEndpoint="/api/v1/collect/amazon/auto"
          source="Static reference CSV + live Amazon.in category sweeps. review_count is a real, live number scraped from Amazon — used here as a demand proxy since actual unit-sales data isn't available without your internal systems"
          columns={[
            { key: "brand", label: "Brand" },
            { key: "id", label: "Product", render: (_v, row) => {
                const m = row.content.match(/Product:\s*(.*)/);
                return m ? m[1] : row.content;
              } },
            { key: "price", label: "Price (₹)" },
            { key: "review_count", label: "Reviews (demand proxy)", render: (v) => v?.toLocaleString() ?? "—" },
            { key: "rating", label: "Rating" },
            { key: "source_link", label: "Verify", render: (_v, row) => <LinkCell metadata={row.metadata} /> },
          ]}
        />
      </div>
    );
  }

  return null;
}

function FlowStep({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="bg-page border border-border-hairline rounded-md px-3 py-2 min-w-[110px]">
      <p className="text-xs font-medium text-ink-primary whitespace-nowrap">{label}</p>
      <p className="text-[10px] text-ink-muted mt-0.5 leading-tight">{detail}</p>
    </div>
  );
}

interface SourceRow {
  table: string;
  staticSrc: string;
  liveSrc: string;
}

interface HowItWorksConfig {
  title: string;
  role: string;
  purpose: string;
  sourceRows: SourceRow[];
  refreshNote: string;
}

const HOW_IT_WORKS: Record<string, HowItWorksConfig> = {
  rd: {
    title: "How R&D Intelligence works",
    role: "R&D / product development",
    purpose:
      "Your job is spotting formulation gaps and ingredient trends before a competitor locks them in. This page exists so you're comparing real ingredient lists and real prices, not guessing.",
    sourceRows: [
      { table: "Competitor Products", staticSrc: "competitor_products.csv (full ingredients, claims, price)", liveSrc: "Amazon.in — rotates across product categories (serum, shampoo, sunscreen, moisturiser), not just brand-name search, so you see the whole competitive category" },
    ],
    refreshNote: "Refresh sweeps a different product category each time, so repeated clicks broaden coverage instead of re-fetching the same brand.",
  },
  marketing: {
    title: "How Marketing Intelligence works",
    role: "Marketing / content / SEO",
    purpose:
      "You need to know what people are searching for, what they're saying about the brand, and what competitors are doing in PR — in one place, without manually checking four different sites.",
    sourceRows: [
      { table: "SEO Keywords", staticSrc: "seo_keywords.csv (search volume, CPC, competition)", liveSrc: "Google Autocomplete — real query suggestions, no volume data (needs a paid SEO API for that)" },
      { table: "News Mentions", staticSrc: "— (no static seed)", liveSrc: "Google News RSS — real articles, rotating brand/competitor search terms" },
      { table: "Customer Reviews", staticSrc: "customer_reviews.csv (sentiment-labeled)", liveSrc: "Amazon.in product pages — real review text/rating/author, not sentiment-labeled" },
      { table: "Social Posts", staticSrc: "social_media.csv (Instagram/Reddit/Twitter, engagement + sentiment)", liveSrc: "YouTube search — real videos/channels, rotating brand/competitor queries" },
    ],
    refreshNote: "Refresh picks a different random query each time (not the same search repeatedly) and only stores genuinely new items.",
  },
  sales: {
    title: "How Sales Intelligence works",
    role: "Sales / revenue",
    purpose:
      "What you actually need — units sold, revenue, regional demand — lives in your POS/order systems, not the public web. Nothing here can scrape that. What this page gives you instead is a real, defensible proxy signal (review volume) to prioritize with until that data is connected.",
    sourceRows: [
      { table: "Market Demand Proxy", staticSrc: "competitor_products.csv", liveSrc: "Amazon.in category sweeps — real review counts, used as a demand proxy (more reviews ≈ more units sold, a real analyst heuristic, not a guarantee)" },
    ],
    refreshNote: "Refresh sweeps a different product category each time. This will never become real sales data — connect your internal systems via Data Upload for that.",
  },
  social: {
    title: "How Social Listening works",
    role: "Social listening / brand reputation",
    purpose:
      "Your job is catching problems fast — a bad review going unaddressed, a complaint pattern forming — and knowing what people are saying in public video/social content, not just what's in your own review inbox.",
    sourceRows: [
      { table: "Complaint Watch (negative reviews)", staticSrc: "customer_reviews.csv, filtered to negative", liveSrc: "Amazon.in reviews (not sentiment-labeled yet, so new live reviews need manual triage for now)" },
      { table: "Social Posts & Video Mentions", staticSrc: "social_media.csv (Instagram/Reddit/Twitter)", liveSrc: "YouTube search — rotates brand/competitor review queries each refresh" },
    ],
    refreshNote: "Refresh picks a different query each time and only stores genuinely new items — repeat clicks broaden coverage instead of re-fetching the same search.",
  },
  executive: {
    title: "How Executive AI works",
    role: "Executive / cross-department view",
    purpose:
      "You don't have time to visit R&D, Marketing, Sales, and Social separately before a briefing. This page rolls up what all of them are seeing, and \"Refresh All\" pulls fresh data from every live source in one click instead of four.",
    sourceRows: [],
    refreshNote: "\"Refresh All Live Sources\" runs the Amazon, News, Keywords, YouTube, and Reviews collectors together and reports how many genuinely new items each one found.",
  },
};

function DepartmentHowItWorks({ slug }: { slug: string }) {
  const [open, setOpen] = useState(true);
  const config = HOW_IT_WORKS[slug];
  if (!config) return null;

  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-6">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between w-full text-left"
      >
        <h2 className="text-lg font-semibold text-ink-primary">{config.title}</h2>
        <span className="text-ink-muted text-sm">{open ? "Hide ▲" : "Show ▼"}</span>
      </button>

      {open && (
        <div className="mt-4 space-y-5">
          <p className="text-sm text-ink-secondary">
            <span className="text-ink-primary font-medium">If you're {config.role}:</span> {config.purpose}
          </p>

          <div>
            <p className="text-xs font-medium text-ink-muted mb-2 uppercase tracking-wide">Data flow</p>
            <div className="flex items-center gap-2 flex-wrap">
              <FlowStep label="Collect" detail="static CSV or live scrape/API" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="Dedupe" detail="skip anything already stored" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="Chunk + Embed" detail="sentence-transformers" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="ChromaDB" detail="persistent vector store" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="Browse (tables)" detail="paginated, no LLM" />
            </div>
            <div className="flex items-center gap-2 flex-wrap mt-2">
              <span className="text-ink-muted text-xs ml-1">or, from the same store:</span>
              <FlowStep label="Retrieve top-k" detail="vector similarity search" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="LLM" detail="OpenRouter, free-tier + fallback" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="Evaluate" detail="groundedness / hallucination check" />
              <span className="text-ink-muted">→</span>
              <FlowStep label="Answer" detail="shown in chat panel below" />
            </div>
          </div>

          {config.sourceRows.length > 0 && (
            <div>
              <p className="text-xs font-medium text-ink-muted mb-2 uppercase tracking-wide">Where each table&apos;s data actually comes from</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border-hairline">
                      <th className="text-left py-1.5 pr-4 text-ink-muted font-medium">Table</th>
                      <th className="text-left py-1.5 pr-4 text-ink-muted font-medium">Static source</th>
                      <th className="text-left py-1.5 pr-4 text-ink-muted font-medium">Refresh button fetches from</th>
                    </tr>
                  </thead>
                  <tbody>
                    {config.sourceRows.map((r) => (
                      <tr key={r.table} className="border-b border-border-hairline/50">
                        <td className="py-1.5 pr-4 text-ink-primary whitespace-nowrap">{r.table}</td>
                        <td className="py-1.5 pr-4 text-ink-secondary">{r.staticSrc}</td>
                        <td className="py-1.5 pr-4 text-ink-secondary">{r.liveSrc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p className="text-xs text-ink-muted">{config.refreshNote}</p>
        </div>
      )}
    </div>
  );
}
