"use client";

import { useState, useEffect } from "react";
import { authFetch } from "@/lib/api";

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState("r_and_d");

  useEffect(() => {
    authFetch("/api/v1/prompts")
      .then((r) => (r.ok ? r.json() : { prompts: [] }))
      .then((data) => setPrompts(data.prompts || []))
      .catch(() => {});
  }, []);

  const filtered = selectedDept ? prompts.filter((p) => p.department === selectedDept) : prompts;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-ink-primary">Prompt Management</h1>

      <div className="flex gap-2">
        {["r_and_d", "marketing", "sales", "executive", "social_listening", "performance_marketing"].map((dept) => (
          <button
            key={dept}
            onClick={() => setSelectedDept(dept)}
            className={`px-3 py-1 rounded-md text-sm ${selectedDept === dept ? "bg-brand text-black" : "bg-page text-ink-secondary"}`}
          >
            {dept.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.map((prompt, i) => (
          <div key={i} className="bg-surface border border-border-hairline rounded-lg p-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-ink-primary font-medium">{prompt.task}</h3>
                <p className="text-sm text-ink-muted">v{prompt.version} • {prompt.department}</p>
              </div>
            </div>
            <pre className="text-sm text-ink-secondary bg-page rounded-md p-4 overflow-x-auto whitespace-pre-wrap">
              {prompt.template}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
