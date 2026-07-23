"use client";

import { useState } from "react";
import Markdown from "@/components/Markdown";
import { getSourceLink } from "@/lib/sourceLinks";
import { authFetch } from "@/lib/api";

const departments = [
  { value: "r_and_d", label: "R&D Intelligence" },
  { value: "marketing", label: "Marketing" },
  { value: "sales", label: "Sales" },
  { value: "executive", label: "Executive" },
  { value: "social_listening", label: "Social Listening" },
  { value: "performance_marketing", label: "Performance Marketing" },
];

export default function QueryPage() {
  const [question, setQuestion] = useState("");
  const [department, setDepartment] = useState("r_and_d");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!question.trim()) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/v1/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, department }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const detail = typeof body?.detail === "string" && body.detail.trim() ? body.detail : null;
        setResult({ error: detail ? `Request failed (${res.status}): ${detail}` : `Request failed (${res.status})` });
      } else {
        setResult(await res.json());
      }
    } catch (err) {
      setResult({ error: "Failed to query" });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-ink-primary">Intelligence Query</h1>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 space-y-4">
        <div className="flex gap-4">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2"
          >
            {departments.map((d) => (
              <option key={d.value} value={d.value}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-4">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a business intelligence question..."
            className="flex-1 bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-3 resize-none"
            rows={3}
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading || !question.trim()}
          className="bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black px-6 py-2 rounded-md font-medium transition-colors"
        >
          {loading ? "Analyzing..." : "Query Intelligence"}
        </button>
      </div>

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
              <p className="text-sm text-ink-secondary">Latency</p>
              <p className="text-ink-primary font-medium">{result.latency_ms?.toFixed(0)}ms</p>
            </div>
            <div className="bg-surface border border-border-hairline rounded-lg p-4">
              <p className="text-sm text-ink-secondary">Cost</p>
              <p className="text-ink-primary font-medium">${result.cost?.toFixed(6)}</p>
            </div>
          </div>

          {result.evaluation && (
            <div className="bg-surface border border-border-hairline rounded-lg p-6">
              <h2 className="text-lg font-semibold text-ink-primary mb-4">Evaluation</h2>
              <div className="grid grid-cols-5 gap-4">
                {[
                  { label: "Groundedness", value: result.evaluation.groundedness_score },
                  { label: "Hallucination", value: result.evaluation.hallucination_score },
                  { label: "Confidence", value: result.evaluation.confidence_score },
                  { label: "Citations", value: result.evaluation.citation_coverage },
                  { label: "Quality", value: result.evaluation.quality_score },
                ].map((s) => (
                  <div key={s.label} className="text-center p-3 bg-page border border-border-hairline rounded-md">
                    <p className={`text-xl font-bold tabular-nums ${s.value > 0.7 ? "text-status-good-text" : s.value > 0.4 ? "text-status-warning-text" : "text-status-critical"}`}>
                      {(s.value * 100).toFixed(0)}%
                    </p>
                    <p className="text-xs text-ink-secondary mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4">
                <span className={`px-3 py-1 rounded-full text-sm ${result.evaluation.is_accepted ? "bg-status-good/15 text-status-good-text" : "bg-status-critical/15 text-status-critical"}`}>
                  {result.evaluation.is_accepted ? "Accepted" : "Rejected — needs review"}
                </span>
              </div>
            </div>
          )}

          {result.sources?.length > 0 && (
            <div className="bg-surface border border-border-hairline rounded-lg p-6">
              <h2 className="text-lg font-semibold text-ink-primary mb-4">Sources</h2>
              <div className="space-y-2">
                {result.sources.map((s: any, i: number) => {
                  const link = getSourceLink(s.metadata || {});
                  return (
                    <div key={i} className="p-3 bg-page rounded-md">
                      <p className="text-sm text-ink-secondary">{s.content}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <p className="text-xs text-ink-muted">
                          Relevance: {((s.relevance_score || 0) * 100).toFixed(0)}%
                        </p>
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
        </div>
      )}
    </div>
  );
}
