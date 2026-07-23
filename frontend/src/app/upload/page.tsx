"use client";

import { useState, useRef } from "react";
import { authFetch } from "@/lib/api";

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [collection, setCollection] = useState("default");
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("source_name", sourceName || file.name);
    formData.append("collection_name", collection);

    try {
      const res = await authFetch("/api/v1/ingest", { method: "POST", body: formData });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const detail = typeof body?.detail === "string" && body.detail.trim() ? body.detail : null;
        setResult({ error: detail ? `Upload failed (${res.status}): ${detail}` : `Upload failed (${res.status})` });
      } else {
        setResult(await res.json());
      }
    } catch (err) {
      setResult({ error: "Upload failed" });
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-ink-primary">Data Upload & Ingestion</h1>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 space-y-4">
        <div
          onClick={() => fileRef.current?.click()}
          className="border-2 border-dashed border-border-hairline rounded-lg p-12 text-center cursor-pointer hover:border-gray-500 transition-colors"
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.json"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="hidden"
          />
          {file ? (
            <div>
              <p className="text-ink-primary font-medium">{file.name}</p>
              <p className="text-ink-secondary text-sm mt-1">{(file.size / 1024).toFixed(1)} KB</p>
            </div>
          ) : (
            <div>
              <p className="text-ink-secondary">Click to upload CSV, Excel, or JSON</p>
              <p className="text-ink-muted text-sm mt-1">File will be validated, cleaned, and indexed</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-ink-secondary mb-1 block">Source Name</label>
            <input
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="e.g., Competitor Catalogue Q1"
              className="w-full bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2"
            />
          </div>
          <div>
            <label className="text-sm text-ink-secondary mb-1 block">Collection</label>
            <input
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              placeholder="e.g., competitors"
              className="w-full bg-page text-ink-primary border border-border-hairline rounded-md px-4 py-2"
            />
          </div>
        </div>

        <button
          onClick={handleUpload}
          disabled={loading || !file}
          className="bg-brand hover:opacity-90 disabled:bg-surface disabled:text-ink-muted text-black px-6 py-2 rounded-md font-medium transition-colors"
        >
          {loading ? "Processing..." : "Upload & Process"}
        </button>
      </div>

      {result && !result.error && (
        <div className="space-y-4">
          <div className="bg-surface border border-border-hairline rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink-primary mb-4">Validation Results</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-3 bg-page rounded-md">
                <p className="text-sm text-ink-secondary">Total Rows</p>
                <p className="text-xl font-bold text-ink-primary">{result.validation?.total_rows}</p>
              </div>
              <div className="p-3 bg-page rounded-md">
                <p className="text-sm text-ink-secondary">Valid Rows</p>
                <p className="text-xl font-bold text-status-good-text">{result.validation?.valid_rows}</p>
              </div>
              <div className="p-3 bg-page rounded-md">
                <p className="text-sm text-ink-secondary">Schema Match</p>
                <p className={`text-xl font-bold ${result.validation?.schema_matches ? "text-status-good-text" : "text-status-critical"}`}>
                  {result.validation?.schema_matches ? "Yes" : "No"}
                </p>
              </div>
            </div>

            {result.validation?.warnings?.length > 0 && (
              <div className="mt-4">
                <p className="text-sm text-status-warning-text mb-2">Warnings:</p>
                {result.validation.warnings.map((w: any, i: number) => (
                  <p key={i} className="text-sm text-ink-secondary">• {w.message || `${w.type}: ${w.column || ""}`}</p>
                ))}
              </div>
            )}
          </div>

          <div className="bg-surface border border-border-hairline rounded-lg p-6">
            <h2 className="text-lg font-semibold text-ink-primary mb-4">Processing Results</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-page rounded-md">
                <p className="text-sm text-ink-secondary">Chunks Created</p>
                <p className="text-xl font-bold text-brand">{result.processing?.chunks_created}</p>
              </div>
              <div className="p-3 bg-page rounded-md">
                <p className="text-sm text-ink-secondary">Collection</p>
                <p className="text-xl font-bold text-ink-primary">{result.processing?.collection}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
