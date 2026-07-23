"use client";

import { useState, useEffect, useCallback } from "react";
import { authFetch } from "@/lib/api";

interface Column {
  key: string;
  label: string;
  render?: (value: any, row: any) => React.ReactNode;
}

interface BrowseResponse {
  items: { id: string; content: string; metadata: Record<string, any> }[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export default function PaginatedTable({
  title,
  collection,
  columns,
  filters,
  pageSize = 10,
  refreshEndpoint,
  source,
}: {
  title: string;
  collection: string;
  columns: Column[];
  filters?: Record<string, string>;
  pageSize?: number;
  /** POST endpoint that goes out and fetches fresh data for this table (e.g. "/api/v1/collect/news/auto"). Omit if there's no live source. */
  refreshEndpoint?: string;
  /** Plain-language description of where this table's data actually comes from, shown below it for transparency. */
  source: string;
}) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BrowseResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize), ...filters });
    try {
      const res = await authFetch(`/api/v1/collections/${collection}/browse?${params}`);
      setData(res.ok ? await res.json() : null);
    } catch {
      setData(null);
    }
    setLoading(false);
  }, [page, pageSize, collection, JSON.stringify(filters)]);

  useEffect(() => {
    setPage(1);
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRefresh = async () => {
    if (!refreshEndpoint) return;
    setRefreshing(true);
    setRefreshStatus("Fetching fresh data from source...");
    try {
      const res = await authFetch(refreshEndpoint, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setRefreshStatus(
          typeof body?.detail === "string" && body.detail.trim()
            ? `Refresh failed: ${body.detail}`
            : `Refresh failed (${res.status})`
        );
      } else {
        const result = await res.json();
        setRefreshStatus(result.message || "No new data found");
        if (result.new_items > 0) {
          setPage(1);
          await load();
        }
      }
    } catch {
      setRefreshStatus("Refresh failed — is the backend running?");
    }
    setRefreshing(false);
  };

  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-6">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-lg font-semibold text-ink-primary">{title}</h2>
        <div className="flex items-center gap-3">
          {data && <span className="text-xs text-ink-muted">{data.total} total</span>}
          {refreshEndpoint && (
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="text-xs px-3 py-1.5 bg-brand hover:opacity-90 disabled:bg-page disabled:text-ink-muted text-black rounded-md font-medium transition-opacity"
            >
              {refreshing ? "Fetching..." : "↻ Refresh"}
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-ink-muted mb-4">Source: {source}</p>

      {refreshStatus && (
        <div className="bg-page border border-border-hairline rounded-md p-2 mb-4 text-xs text-ink-secondary">
          {refreshStatus}
        </div>
      )}

      {loading && <p className="text-sm text-ink-muted">Loading...</p>}
      {!loading && (!data || data.items.length === 0) && (
        <p className="text-sm text-ink-muted">No rows match — try Load Sample Data or Refresh above.</p>
      )}

      {!loading && data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border-hairline">
                  {columns.map((c) => (
                    <th key={c.key} className="text-left py-2 pr-4 text-ink-muted font-medium whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id} className="border-b border-border-hairline/50">
                    {columns.map((c) => (
                      <td key={c.key} className="py-2 pr-4 text-ink-secondary align-top">
                        {c.render ? c.render(row.metadata[c.key], row) : (row.metadata[c.key] ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="text-xs px-3 py-1.5 bg-page border border-border-hairline rounded-md text-ink-secondary disabled:text-ink-muted disabled:opacity-50"
            >
              ← Prev
            </button>
            <span className="text-xs text-ink-muted">
              Page {data.page} of {data.total_pages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
              disabled={page >= data.total_pages}
              className="text-xs px-3 py-1.5 bg-page border border-border-hairline rounded-md text-ink-secondary disabled:text-ink-muted disabled:opacity-50"
            >
              Next →
            </button>
          </div>
        </>
      )}
    </div>
  );
}
