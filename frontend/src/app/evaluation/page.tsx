"use client";

import { useEffect, useState } from "react";
import { Paperclip, Siren, Target, BookOpen, Star, CheckCircle2 } from "lucide-react";
import PaginatedTable from "@/components/PaginatedTable";
import { authFetch } from "@/lib/api";

interface EvalStats {
  total_evaluated: number;
  acceptance_rate: number | null;
  avg_groundedness: number | null;
  avg_hallucination: number | null;
  avg_confidence: number | null;
  avg_quality: number | null;
  by_department: Record<string, number>;
}

function ScoreTile({ label, value, icon: Icon, invert }: { label: string; value: number | null; icon: any; invert?: boolean }) {
  const pct = value === null ? null : Math.round(value * 100);
  const good = pct === null ? false : invert ? pct <= 30 : pct >= 65;
  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-5">
      <div className="flex items-center gap-2">
        <Icon size={16} className="text-brand" strokeWidth={2} />
        <p className="text-sm text-ink-secondary">{label}</p>
      </div>
      <p className={`text-3xl font-bold mt-2 tabular-nums ${pct === null ? "text-ink-muted" : good ? "text-status-good-text" : "text-ink-primary"}`}>
        {pct === null ? "—" : `${pct}%`}
      </p>
    </div>
  );
}

function FlowStep({ label }: { label: string }) {
  return (
    <div className="bg-page border border-border-hairline rounded-md px-3 py-2 text-xs font-medium text-ink-secondary whitespace-nowrap">
      {label}
    </div>
  );
}

export default function EvaluationPage() {
  const [stats, setStats] = useState<EvalStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch("/api/v1/evaluation/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { setStats(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const metrics = [
    { name: "Groundedness", desc: "Is the answer supported by retrieved sources?", threshold: ">70%", icon: Paperclip, value: stats?.avg_groundedness ?? null },
    { name: "Hallucination", desc: "Does the response contain fabricated claims?", threshold: "<30%", icon: Siren, value: stats?.avg_hallucination ?? null, invert: true },
    { name: "Confidence", desc: "How confident is the model in its answer?", threshold: ">60%", icon: Target, value: stats?.avg_confidence ?? null },
    { name: "Citation Coverage", desc: "Are sources properly cited in the response?", threshold: "All cited", icon: BookOpen, value: null },
    { name: "Quality Score", desc: "Composite score of all evaluation metrics.", threshold: ">65%", icon: Star, value: stats?.avg_quality ?? null },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-ink-primary">AI Evaluation Engine</h1>
        <p className="text-ink-secondary mt-2">
          Every answer from the <span className="text-ink-primary">/query</span> page is scored by an LLM-as-judge
          before being shown — this page reflects what actually happened, not a mockup.
        </p>
      </div>

      {!loading && (!stats || stats.total_evaluated === 0) && (
        <div className="bg-status-warning/10 border border-status-warning/40 rounded-lg p-4 text-sm text-status-warning">
          No evaluations logged yet — the numbers below are the thresholds the engine checks against, not live
          averages. Run a question on the <a href="/query" className="underline">Query</a> page to populate real data.
        </div>
      )}

      {stats && stats.total_evaluated > 0 && (
        <div className="bg-surface border border-border-hairline rounded-lg p-4 flex items-center gap-6">
          <div>
            <p className="text-2xl font-bold text-ink-primary tabular-nums">{stats.total_evaluated}</p>
            <p className="text-xs text-ink-muted">answers evaluated</p>
          </div>
          <div className="w-px h-10 bg-border-hairline" />
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-status-good-text" />
            <div>
              <p className="text-2xl font-bold text-ink-primary tabular-nums">{Math.round((stats.acceptance_rate ?? 0) * 100)}%</p>
              <p className="text-xs text-ink-muted">accepted (passed all thresholds)</p>
            </div>
          </div>
          {Object.keys(stats.by_department).length > 0 && (
            <>
              <div className="w-px h-10 bg-border-hairline" />
              <div className="flex flex-wrap gap-2">
                {Object.entries(stats.by_department).map(([dept, count]) => (
                  <span key={dept} className="text-xs bg-page border border-border-hairline rounded-full px-2.5 py-1 text-ink-secondary">
                    {dept.replace(/_/g, " ")}: <span className="text-ink-primary font-medium">{count}</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div className="bg-surface border border-border-hairline rounded-lg p-6">
        <h2 className="text-lg font-semibold text-ink-primary mb-1">
          {stats && stats.total_evaluated > 0 ? "Live Averages" : "How It Works"}
        </h2>
        <p className="text-sm text-ink-secondary mb-6">
          Every AI response is automatically evaluated before being returned. Responses that fail quality checks
          are flagged as rejected rather than silently shown.
        </p>

        <div className="grid grid-cols-5 gap-4">
          {metrics.map((metric) => (
            <div key={metric.name} className="bg-page border border-border-hairline rounded-lg p-4">
              <metric.icon size={20} className="text-brand" strokeWidth={2} />
              <h3 className="text-ink-primary font-medium mt-2">{metric.name}</h3>
              <p className="text-sm text-ink-secondary mt-1">{metric.desc}</p>
              <p className="text-sm text-status-info mt-2">Threshold: {metric.threshold}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg p-6">
        <h2 className="text-lg font-semibold text-ink-primary mb-4">Evaluation Pipeline</h2>
        <div className="flex items-center gap-2 flex-wrap">
          {[
            "User Query", "RAG Retrieval", "LLM Response", "Groundedness Check",
            "Hallucination Check", "Confidence Assessment", "Quality Score", "Accept / Reject",
          ].map((step, i, arr) => (
            <div key={i} className="flex items-center gap-2">
              <FlowStep label={step} />
              {i < arr.length - 1 && <span className="text-ink-muted">→</span>}
            </div>
          ))}
        </div>
      </div>

      <PaginatedTable
        title="Evaluation History"
        collection="evaluation_history"
        pageSize={10}
        source="Logged automatically every time the /query page runs a real evaluation — not seeded or fabricated"
        columns={[
          { key: "question", label: "Question" },
          { key: "department", label: "Department", render: (v) => (v || "").replace(/_/g, " ") },
          { key: "groundedness_score", label: "Grounded", render: (v) => v != null ? `${Math.round(v * 100)}%` : "—" },
          { key: "hallucination_score", label: "Hallucination", render: (v) => v != null ? `${Math.round(v * 100)}%` : "—" },
          { key: "quality_score", label: "Quality", render: (v) => v != null ? `${Math.round(v * 100)}%` : "—" },
          { key: "is_accepted", label: "Result", render: (v) => (
              <span className={`text-xs px-2 py-0.5 rounded-full ${v ? "bg-status-good/15 text-status-good-text" : "bg-status-critical/15 text-status-critical"}`}>
                {v ? "Accepted" : "Rejected"}
              </span>
            ) },
          { key: "model_used", label: "Model" },
        ]}
      />
    </div>
  );
}
