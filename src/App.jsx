import { useState, useRef, useEffect } from "react";

const ANTHROPIC_MODEL = "claude-sonnet-4-20250514";

const colors = {
  bg: "#0D0D0F",
  surface: "#16161A",
  border: "#2A2A32",
  accent: "#6EE7B7",
  accentDim: "#1A3D30",
  text: "#E8E8F0",
  muted: "#6B6B80",
  warn: "#F59E0B",
  danger: "#F87171",
};

const tabs = ["RICE Scorer", "PRD Generator"];

function Spinner() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: colors.accent, fontSize: 13 }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: "spin 1s linear infinite" }}>
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      Thinking...
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function Tag({ color, children }) {
  return (
    <span style={{
      background: color + "22",
      color,
      border: `1px solid ${color}44`,
      borderRadius: 4,
      padding: "2px 8px",
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: 1,
      textTransform: "uppercase",
    }}>{children}</span>
  );
}

function ScoreBar({ value, max }) {
  const pct = Math.min(100, (value / max) * 100);
  const hue = (pct / 100) * 120;
  return (
    <div style={{ background: "#ffffff10", borderRadius: 4, height: 6, width: "100%" }}>
      <div style={{
        height: "100%",
        width: `${pct}%`,
        background: `hsl(${hue}, 70%, 55%)`,
        borderRadius: 4,
        transition: "width 0.5s ease",
      }} />
    </div>
  );
}

function RICEScorer() {
  const [features, setFeatures] = useState([
    { name: "", reach: "", impact: "", confidence: "", effort: "" }
  ]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");

  const addRow = () => setFeatures([...features, { name: "", reach: "", impact: "", confidence: "", effort: "" }]);
  const removeRow = (i) => setFeatures(features.filter((_, idx) => idx !== i));
  const update = (i, field, val) => {
    const f = [...features];
    f[i] = { ...f[i], [field]: val };
    setFeatures(f);
  };

  const compute = () => {
    const scored = features
      .filter(f => f.name)
      .map(f => {
        const R = parseFloat(f.reach) || 0;
        const I = parseFloat(f.impact) || 0;
        const C = parseFloat(f.confidence) || 0;
        const E = parseFloat(f.effort) || 1;
        const score = E > 0 ? (R * I * (C / 100)) / E : 0;
        return { ...f, score: parseFloat(score.toFixed(2)) };
      })
      .sort((a, b) => b.score - a.score);
    setResults(scored);
    return scored;
  };

  const analyze = async () => {
    const scored = compute();
    if (!scored.length) return;
    setLoading(true);
    setAiAnalysis("");

    const prompt = `You are a senior product manager. Here are features scored using the RICE framework:

${scored.map((f, i) => `${i + 1}. "${f.name}" — RICE Score: ${f.score} (Reach: ${f.reach}, Impact: ${f.impact}, Confidence: ${f.confidence}%, Effort: ${f.effort} person-months)`).join("\n")}

Provide:
1. A 2-sentence strategic summary of the prioritization
2. Your top recommendation for what to build first and why
3. One risk or consideration for the lowest-ranked item
Keep it punchy and direct — max 150 words total.`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ANTHROPIC_MODEL,
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      setAiAnalysis(data.content?.[0]?.text || "No analysis returned.");
    } catch (e) {
      setAiAnalysis("Error calling AI. Please try again.");
    }
    setLoading(false);
  };

  const maxScore = results.length ? results[0].score : 1;
  const impactLabels = { 3: "Massive", 2: "High", 1: "Medium", 0.5: "Low", 0.25: "Minimal" };

  return (
    <div>
      <p style={{ color: colors.muted, fontSize: 13, marginBottom: 24, lineHeight: 1.6 }}>
        Score features using <strong style={{ color: colors.text }}>Reach × Impact × Confidence ÷ Effort</strong>.
        Fill in your backlog below, then let AI synthesize the results.
      </p>

      {/* Field legend */}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 32px", gap: 8, marginBottom: 8 }}>
        {["Feature Name", "Reach /mo", "Impact (0.25–3)", "Confidence %", "Effort (mo)", ""].map((h, i) => (
          <div key={i} style={{ fontSize: 11, color: colors.muted, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>{h}</div>
        ))}
      </div>

      {features.map((f, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 32px", gap: 8, marginBottom: 8 }}>
          {["name", "reach", "impact", "confidence", "effort"].map(field => (
            <input
              key={field}
              value={f[field]}
              onChange={e => update(i, field, e.target.value)}
              placeholder={field === "name" ? "e.g. Smart notifications" : field === "impact" ? "0.25–3" : field === "confidence" ? "0–100" : ""}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
                color: colors.text,
                padding: "8px 12px",
                fontSize: 13,
                outline: "none",
                width: "100%",
                boxSizing: "border-box",
              }}
            />
          ))}
          <button onClick={() => removeRow(i)} style={{
            background: "transparent",
            border: `1px solid ${colors.border}`,
            borderRadius: 6,
            color: colors.muted,
            cursor: "pointer",
            fontSize: 16,
            lineHeight: 1,
          }}>×</button>
        </div>
      ))}

      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <button onClick={addRow} style={{
          background: "transparent",
          border: `1px solid ${colors.border}`,
          borderRadius: 6,
          color: colors.muted,
          cursor: "pointer",
          fontSize: 13,
          padding: "8px 16px",
        }}>+ Add Feature</button>
        <button onClick={analyze} style={{
          background: colors.accent,
          border: "none",
          borderRadius: 6,
          color: "#0D0D0F",
          cursor: "pointer",
          fontSize: 13,
          fontWeight: 700,
          padding: "8px 20px",
        }}>Score & Analyze →</button>
      </div>

      {results.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <div style={{ fontSize: 11, color: colors.muted, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", marginBottom: 12 }}>Ranked Results</div>
          {results.map((f, i) => (
            <div key={i} style={{
              background: colors.surface,
              border: `1px solid ${i === 0 ? colors.accent + "66" : colors.border}`,
              borderRadius: 8,
              padding: "14px 18px",
              marginBottom: 10,
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ color: i === 0 ? colors.accent : colors.muted, fontSize: 13, fontWeight: 700, minWidth: 20 }}>#{i + 1}</span>
                  <span style={{ color: colors.text, fontSize: 14, fontWeight: 600 }}>{f.name}</span>
                  {i === 0 && <Tag color={colors.accent}>Top Pick</Tag>}
                </div>
                <span style={{ color: i === 0 ? colors.accent : colors.text, fontSize: 20, fontWeight: 800 }}>{f.score}</span>
              </div>
              <ScoreBar value={f.score} max={maxScore} />
              <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
                {[["Reach", f.reach + "/mo"], ["Impact", f.impact], ["Confidence", f.confidence + "%"], ["Effort", f.effort + " mo"]].map(([k, v]) => (
                  <div key={k} style={{ fontSize: 11, color: colors.muted }}>
                    <span>{k} </span><span style={{ color: colors.text }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {loading && <div style={{ marginTop: 20 }}><Spinner /></div>}
      {aiAnalysis && (
        <div style={{
          marginTop: 20,
          background: colors.accentDim,
          border: `1px solid ${colors.accent}44`,
          borderRadius: 8,
          padding: 20,
        }}>
          <div style={{ fontSize: 11, color: colors.accent, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 }}>AI Strategic Analysis</div>
          <p style={{ color: colors.text, fontSize: 14, lineHeight: 1.7, margin: 0, whiteSpace: "pre-wrap" }}>{aiAnalysis}</p>
        </div>
      )}
    </div>
  );
}

function PRDGenerator() {
  const [form, setForm] = useState({
    feature: "",
    problem: "",
    users: "",
    metrics: "",
    constraints: "",
  });
  const [prd, setPrd] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const update = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const fields = [
    { key: "feature", label: "Feature Name", placeholder: "e.g. Smart Notification Bundling", rows: 1 },
    { key: "problem", label: "Problem Statement", placeholder: "What user pain are we solving? What's broken today?", rows: 3 },
    { key: "users", label: "Target Users", placeholder: "Who are the primary users? e.g. Power users who receive 50+ notifications/day", rows: 2 },
    { key: "metrics", label: "Success Metrics", placeholder: "How will we know it worked? e.g. 20% reduction in notification dismissal rate", rows: 2 },
    { key: "constraints", label: "Constraints / Out of Scope (optional)", placeholder: "Technical limits, timeline, what we're NOT building", rows: 2 },
  ];

  const generate = async () => {
    if (!form.feature || !form.problem) return;
    setLoading(true);
    setPrd("");

    const prompt = `You are a senior product manager. Generate a professional, concise PRD for the following feature.

Feature: ${form.feature}
Problem: ${form.problem}
Target Users: ${form.users}
Success Metrics: ${form.metrics}
Constraints: ${form.constraints || "None specified"}

Write a complete PRD with these sections:
## Overview
## Problem
## Goals & Non-Goals
## User Stories
## Functional Requirements
## Success Metrics
## Open Questions

Be concrete and specific. Use bullet points within sections. Keep the total under 500 words. Write like a PM who ships, not a consultant.`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: ANTHROPIC_MODEL,
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      setPrd(data.content?.[0]?.text || "");
    } catch (e) {
      setPrd("Error generating PRD. Please try again.");
    }
    setLoading(false);
  };

  const copy = () => {
    navigator.clipboard.writeText(prd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderPrd = (text) => {
    return text.split("\n").map((line, i) => {
      if (line.startsWith("## ")) {
        return <div key={i} style={{ color: colors.accent, fontWeight: 700, fontSize: 13, letterSpacing: 0.5, marginTop: 20, marginBottom: 6, textTransform: "uppercase" }}>{line.slice(3)}</div>;
      }
      if (line.startsWith("- ") || line.startsWith("* ")) {
        return <div key={i} style={{ color: colors.text, fontSize: 13, lineHeight: 1.7, paddingLeft: 16, position: "relative" }}>
          <span style={{ position: "absolute", left: 0, color: colors.accent }}>·</span>
          {line.slice(2)}
        </div>;
      }
      if (line.trim() === "") return <div key={i} style={{ height: 4 }} />;
      return <div key={i} style={{ color: colors.text, fontSize: 13, lineHeight: 1.7 }}>{line}</div>;
    });
  };

  return (
    <div>
      <p style={{ color: colors.muted, fontSize: 13, marginBottom: 24, lineHeight: 1.6 }}>
        Fill in the essentials — AI will draft a complete, structured PRD ready for your team.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        {fields.map(({ key, label, placeholder, rows }) => (
          <div key={key} style={{ gridColumn: key === "feature" ? "1 / -1" : "auto" }}>
            <div style={{ fontSize: 11, color: colors.muted, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>{label}</div>
            <textarea
              rows={rows}
              value={form[key]}
              onChange={e => update(key, e.target.value)}
              placeholder={placeholder}
              style={{
                background: colors.surface,
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
                color: colors.text,
                padding: "10px 14px",
                fontSize: 13,
                outline: "none",
                width: "100%",
                boxSizing: "border-box",
                resize: "vertical",
                lineHeight: 1.5,
                fontFamily: "inherit",
              }}
            />
          </div>
        ))}
      </div>

      <button onClick={generate} disabled={loading || !form.feature || !form.problem} style={{
        background: (!form.feature || !form.problem) ? colors.border : colors.accent,
        border: "none",
        borderRadius: 6,
        color: (!form.feature || !form.problem) ? colors.muted : "#0D0D0F",
        cursor: (!form.feature || !form.problem) ? "not-allowed" : "pointer",
        fontSize: 13,
        fontWeight: 700,
        padding: "10px 24px",
        marginTop: 16,
        transition: "all 0.2s",
      }}>Generate PRD →</button>

      {loading && <div style={{ marginTop: 20 }}><Spinner /></div>}

      {prd && (
        <div style={{ marginTop: 28 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: colors.muted, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>Generated PRD</div>
            <button onClick={copy} style={{
              background: "transparent",
              border: `1px solid ${colors.border}`,
              borderRadius: 6,
              color: copied ? colors.accent : colors.muted,
              cursor: "pointer",
              fontSize: 12,
              padding: "5px 12px",
              transition: "color 0.2s",
            }}>{copied ? "✓ Copied" : "Copy"}</button>
          </div>
          <div style={{
            background: colors.surface,
            border: `1px solid ${colors.border}`,
            borderRadius: 8,
            padding: 24,
          }}>
            {renderPrd(prd)}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div style={{
      background: colors.bg,
      minHeight: "100vh",
      fontFamily: "'DM Mono', 'Fira Code', 'Courier New', monospace",
      color: colors.text,
    }}>
      {/* Header */}
      <div style={{
        borderBottom: `1px solid ${colors.border}`,
        padding: "20px 32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div>
          <div style={{ fontSize: 11, color: colors.accent, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>PM Strategy Suite</div>
          <div style={{ color: colors.muted, fontSize: 12 }}>Prioritization & PRD tooling for product teams</div>
        </div>
        <Tag color={colors.accent}>AI-Powered</Tag>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: `1px solid ${colors.border}`, display: "flex", padding: "0 32px" }}>
        {tabs.map((t, i) => (
          <button key={i} onClick={() => setActiveTab(i)} style={{
            background: "transparent",
            border: "none",
            borderBottom: activeTab === i ? `2px solid ${colors.accent}` : "2px solid transparent",
            color: activeTab === i ? colors.accent : colors.muted,
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 600,
            fontFamily: "inherit",
            padding: "14px 20px",
            marginBottom: -1,
            transition: "color 0.2s",
          }}>{t}</button>
        ))}
      </div>

      {/* Content */}
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 32px" }}>
        {activeTab === 0 ? <RICEScorer /> : <PRDGenerator />}
      </div>
    </div>
  );
}
