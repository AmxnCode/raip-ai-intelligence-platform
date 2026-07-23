"use client";

import { useEffect, useState, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { Package, MessageCircle, KeyRound, Smartphone } from "lucide-react";
import { authFetch } from "@/lib/api";

// Status colors carry meaning (good/neutral/critical), not arbitrary hues —
// sentiment is a state signal, so it borrows the status palette rather than
// a generic categorical one.
const SENTIMENT_COLORS: Record<string, string> = {
  positive: "#00bf6f",
  neutral: "#e5a000",
  negative: "#ff2d55",
};

const BRAND = "#c8ff00";
const TOOLTIP_STYLE = { background: "#18191b", border: "1px solid #363a3f", borderRadius: "10px" };
const AXIS_TICK = { fill: "#777b84", fontSize: 11 };

interface DashboardStats {
  collection_counts: { competitors: number; reviews: number; seo_keywords: number; social_posts: number };
  brand_product_counts: Record<string, number>;
  avg_price_by_brand: Record<string, number>;
  review_sentiment: Record<string, number>;
  social_platform_counts: Record<string, number>;
  top_keywords: { keyword: string; volume: number }[];
  model_routing: { task: string; model: string; cost: string }[];
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [seedStatus, setSeedStatus] = useState<string>("");
  const [seeding, setSeeding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [collectQuery, setCollectQuery] = useState("reequil shampoo");
  const [collecting, setCollecting] = useState(false);
  const [collectStatus, setCollectStatus] = useState<string>("");

  const loadStats = useCallback(async () => {
    try {
      const res = await authFetch("/api/v1/dashboard/stats");
      if (!res.ok) {
        setStats(null);
        setLoading(false);
        return;
      }
      const data = await res.json();
      setStats(data);
    } catch {
      setStats(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleSeed = async () => {
    setSeeding(true);
    setSeedStatus("Seeding data...");
    try {
      const res = await authFetch("/api/v1/seed", { method: "POST" });
      if (!res.ok) {
        setSeedStatus(`Seed failed (${res.status})`);
      } else {
        const data = await res.json();
        setSeedStatus(`Seeded! Collections: ${data.collections?.join(", ")}`);
        await loadStats();
      }
    } catch {
      setSeedStatus("Seed failed — backend may not be running");
    }
    setSeeding(false);
  };

  const handleCollectLive = async () => {
    if (!collectQuery.trim()) return;
    setCollecting(true);
    setCollectStatus("Scraping Amazon.in and Google News — this can take 10–40s...");
    try {
      const [amazonRes, newsRes] = await Promise.all([
        authFetch(`/api/v1/collect/amazon?query=${encodeURIComponent(collectQuery)}`, { method: "POST" }),
        authFetch(`/api/v1/collect/news?query=${encodeURIComponent(collectQuery)}`, { method: "POST" }),
      ]);
      const parts: string[] = [];
      if (amazonRes.ok) {
        const d = await amazonRes.json();
        parts.push(`${d.collected} Amazon listings`);
      } else {
        parts.push("Amazon collection failed");
      }
      if (newsRes.ok) {
        const d = await newsRes.json();
        parts.push(`${d.collected} news articles`);
      } else {
        parts.push("News collection failed");
      }
      setCollectStatus(`Collected: ${parts.join(", ")}. Refreshing dashboard...`);
      await loadStats();
      setCollectStatus(`Done — ${parts.join(", ")}, indexed just now.`);
    } catch {
      setCollectStatus("Live collection failed — is the backend running?");
    }
    setCollecting(false);
  };

  const brandData = stats
    ? Object.entries(stats.brand_product_counts).map(([brand, products]) => ({ brand, products }))
    : [];

  const priceData = stats
    ? Object.entries(stats.avg_price_by_brand).map(([brand, price]) => ({ brand, price }))
    : [];

  const sentimentData = stats
    ? Object.entries(stats.review_sentiment).map(([name, value]) => ({
        name: name.charAt(0).toUpperCase() + name.slice(1),
        value,
        color: SENTIMENT_COLORS[name] || "#777b84",
      }))
    : [];

  const platformData = stats
    ? Object.entries(stats.social_platform_counts).map(([platform, posts]) => ({ platform, posts }))
    : [];

  const statTiles = [
    { label: "Competitor Products", value: stats?.collection_counts.competitors, Icon: Package },
    { label: "Customer Reviews", value: stats?.collection_counts.reviews, Icon: MessageCircle },
    { label: "SEO Keywords", value: stats?.collection_counts.seo_keywords, Icon: KeyRound },
    { label: "Social Posts", value: stats?.collection_counts.social_posts, Icon: Smartphone },
  ];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-ink-primary">RAIP Intelligence Dashboard</h1>
          <p className="text-ink-secondary mt-2">AI-powered business intelligence for Re&apos;equil</p>
        </div>
        <button
          onClick={handleSeed}
          disabled={seeding}
          className="bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black px-4 py-2 rounded-md text-sm font-medium transition-opacity"
        >
          {seeding ? "Seeding..." : "Load Sample Data"}
        </button>
      </div>

      {seedStatus && (
        <div className="bg-surface border border-border-hairline rounded-lg p-3 text-sm text-ink-secondary">{seedStatus}</div>
      )}

      <div className="bg-surface border border-border-hairline rounded-lg p-4 flex items-center gap-3">
        <div className="flex-1">
          <p className="text-sm text-ink-primary font-medium">Refresh live data</p>
          <p className="text-xs text-ink-muted mt-0.5">
            Reloading this page only re-reads what&apos;s already stored. To actually go back out to Amazon
            and Google News, run a live collection below.
          </p>
        </div>
        <input
          value={collectQuery}
          onChange={(e) => setCollectQuery(e.target.value)}
          placeholder="search query, e.g. reequil shampoo"
          className="bg-page text-ink-primary border border-border-hairline rounded-md px-3 py-2 text-sm w-64"
        />
        <button
          onClick={handleCollectLive}
          disabled={collecting || !collectQuery.trim()}
          className="bg-brand hover:opacity-90 disabled:bg-page disabled:text-ink-muted text-black px-4 py-2 rounded-md text-sm font-medium transition-opacity whitespace-nowrap"
        >
          {collecting ? "Collecting..." : "Collect Live Data"}
        </button>
      </div>

      {collectStatus && (
        <div className="bg-surface border border-border-hairline rounded-lg p-3 text-sm text-ink-secondary">{collectStatus}</div>
      )}

      {!loading && !stats && (
        <div className="bg-status-critical/10 border border-status-critical/40 rounded-lg p-3 text-sm text-status-critical">
          Couldn&apos;t load live stats from the backend — is it running on :8000?
        </div>
      )}

      <div className="grid grid-cols-4 gap-4">
        {statTiles.map((stat) => (
          <div key={stat.label} className="bg-surface border border-border-hairline rounded-lg p-5">
            <div className="flex items-center gap-2">
              <stat.Icon size={16} className="text-brand" strokeWidth={2} />
              <p className="text-sm text-ink-secondary">{stat.label}</p>
            </div>
            <p className="text-3xl font-bold mt-2 text-ink-primary">{stat.value ?? "—"}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-4">Competitor Product Count (live)</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={brandData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" vertical={false} />
              <XAxis dataKey="brand" tick={AXIS_TICK} interval={0} angle={-20} textAnchor="end" height={50} />
              <YAxis tick={AXIS_TICK} />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
              <Bar dataKey="products" fill={BRAND} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-4">Review Sentiment (live)</h2>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={sentimentData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                {sentimentData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="#18191b" strokeWidth={2} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-4">Top SEO Keywords by Search Volume (live)</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={stats?.top_keywords || []} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" horizontal={false} />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis dataKey="keyword" type="category" tick={{ ...AXIS_TICK, fontSize: 10 }} width={140} />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
              <Bar dataKey="volume" fill={BRAND} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-4">Average Price by Brand (₹, live)</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={priceData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#272a2d" horizontal={false} />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis dataKey="brand" type="category" tick={AXIS_TICK} width={90} />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "#ffffff" }} />
              <Bar dataKey="price" fill={BRAND} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg p-6">
        <h2 className="text-lg font-semibold text-ink-primary mb-4">Social Listening Platforms (live)</h2>
        <div className="grid grid-cols-4 gap-4">
          {platformData.map((p) => (
            <div key={p.platform} className="bg-page border border-border-hairline rounded-lg p-4 text-center">
              <p className="text-2xl font-bold text-ink-primary">{p.posts}</p>
              <p className="text-sm text-ink-secondary mt-1">{p.platform}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-3">Data Pipeline</h2>
          <div className="flex items-center gap-2 text-xs flex-wrap">
            {["CSV/Excel", "Amazon/News live collect", "Validate", "Clean", "Chunk", "Embed", "Vector DB", "RAG", "LLM", "Eval", "Insight"].map((step, i) => (
              <div key={step} className="flex items-center gap-2">
                <span className="bg-page border border-border-hairline px-2 py-1 rounded text-ink-secondary whitespace-nowrap">{step}</span>
                {i < 10 && <span className="text-ink-muted">→</span>}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg p-6">
          <h2 className="text-lg font-semibold text-ink-primary mb-3">AI Model Routing (live)</h2>
          <div className="space-y-2">
            {(stats?.model_routing || []).map((m) => (
              <div key={m.task} className="flex items-center justify-between p-2 bg-page rounded border border-border-hairline">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-status-good" />
                  <span className="text-sm text-ink-secondary">{m.task}</span>
                </div>
                <span className="text-xs text-ink-muted">{m.model} · {m.cost}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
