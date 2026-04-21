import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import {
  Inbox, CheckCircle, RotateCcw, Percent, Pencil, Send,
  Filter as FilterIcon, AlertCircle, TrendingUp, TrendingDown, Minus
} from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const AMBER = "#d97706";

const FAMILIES = ["All Families", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS = ["All Segments", "A", "B", "C", "D"];
const REGIONS  = ["All Regions", "Ontario", "Quebec", "British Columbia", "Alberta", "Manitoba", "Saskatchewan", "Atlantic"];
const DIRECTIONS = ["All Changes", "Increase", "Decrease", "Unchanged"];

// Per-family uplift applied by the "global feed" simulator — matches real-world
// cost-driven deltas (feed grains up > minerals up > aquaculture stable).
const FAMILY_UPLIFT = {
  "Dairy Cattle":             0.032,
  "Beef Cattle":              0.021,
  "Swine":                    0.055,
  "Poultry":                  0.041,
  "Aquaculture":              0.018,
  "Minerals & Supplements":   0.068,
};

const AVAILABLE_BATCHES = [
  { id: "GLOBAL-2026-04", label: "Global Feed · April 2026", source: "Nutreco Global Pricing", effective: "2026-05-01" },
  { id: "GLOBAL-2026-03", label: "Global Feed · March 2026", source: "Nutreco Global Pricing", effective: "2026-04-01" },
];

// Deterministic small noise per record so the same feed reads identically each time.
function seededNoise(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return (((h % 1000) / 1000) - 0.5) * 0.02; // ±1%
}

function buildIncoming(activeRecords, batch) {
  return activeRecords.map(r => {
    const uplift = FAMILY_UPLIFT[r.product_family] ?? 0.03;
    const noise = seededNoise(`${batch.id}:${r.id}`);
    const incoming = Math.round(r.net_price * (1 + uplift + noise) * 100) / 100;
    return {
      record_id:        r.id,
      customer_id:      r.customer_id,
      customer_name:    r.customer_name,
      customer_segment: r.customer_segment,
      product_id:       r.product_id,
      product_name:     r.product_name,
      product_family:   r.product_family,
      region:           r.region,
      currency:         r.currency || "CAD",
      current_price:    r.net_price,
      incoming_price:   incoming,
      decision:         "accept",          // "accept" | "keep" | "custom"
      custom_price:     null,
    };
  });
}

function finalPrice(row) {
  if (row.decision === "keep") return row.current_price;
  if (row.decision === "custom" && row.custom_price != null) return row.custom_price;
  return row.incoming_price;
}

function rowDelta(row) {
  const f = finalPrice(row);
  const d = f - row.current_price;
  const pct = row.current_price > 0 ? (d / row.current_price) * 100 : 0;
  return { delta: d, pct };
}

function DecisionPill({ decision }) {
  const map = {
    accept: { label: "Accept new", color: "#059669", bg: "bg-emerald-50", border: "border-emerald-200" },
    keep:   { label: "Keep current", color: "#6b7280", bg: "bg-gray-50",    border: "border-gray-200" },
    custom: { label: "Custom", color: MAGENTA, bg: "bg-pink-50", border: "border-pink-200" },
  };
  const s = map[decision] || map.accept;
  return (
    <span className={`inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded-full border ${s.bg} ${s.border}`}
      style={{ color: s.color }}>
      {s.label}
    </span>
  );
}

function ChangeIcon({ delta }) {
  if (Math.abs(delta) < 0.005) return <Minus className="w-3 h-3 text-gray-300" />;
  return delta > 0
    ? <TrendingUp  className="w-3 h-3" style={{ color: "#059669" }} />
    : <TrendingDown className="w-3 h-3" style={{ color: MAGENTA }} />;
}

export default function PriceUpdates() {
  const [activeRecords, setActiveRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [batch, setBatch] = useState(null);           // selected incoming batch or null
  const [rows, setRows] = useState([]);               // staged diff rows
  const [selected, setSelected] = useState(new Set());
  const [family, setFamily]   = useState("All Families");
  const [segment, setSegment] = useState("All Segments");
  const [region, setRegion]   = useState("All Regions");
  const [direction, setDirection] = useState("All Changes");
  const [pctInput, setPctInput] = useState("");
  const [customInput, setCustomInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);

  useEffect(() => {
    base44.entities.PriceRecord.list("-created_date", 500)
      .then(data => setActiveRecords(data.filter(r => r.status === "Active")))
      .finally(() => setLoading(false));
  }, []);

  const loadBatch = (b) => {
    setBatch(b);
    setRows(buildIncoming(activeRecords, b));
    setSelected(new Set());
    setSubmitResult(null);
  };

  const resetBatch = () => {
    setBatch(null);
    setRows([]);
    setSelected(new Set());
    setSubmitResult(null);
  };

  const filtered = useMemo(() => rows.filter(r => {
    const mF = family  === "All Families" || r.product_family   === family;
    const mS = segment === "All Segments" || r.customer_segment === segment;
    const mR = region  === "All Regions"  || r.region           === region;
    if (!mF || !mS || !mR) return false;
    if (direction === "All Changes") return true;
    const { delta } = rowDelta(r);
    if (direction === "Increase")  return delta >  0.005;
    if (direction === "Decrease")  return delta < -0.005;
    if (direction === "Unchanged") return Math.abs(delta) <= 0.005;
    return true;
  }), [rows, family, segment, region, direction]);

  const allFilteredSelected = filtered.length > 0 && filtered.every(r => selected.has(r.record_id));
  const toggleAllFiltered = () => {
    const next = new Set(selected);
    if (allFilteredSelected) filtered.forEach(r => next.delete(r.record_id));
    else                     filtered.forEach(r => next.add(r.record_id));
    setSelected(next);
  };
  const toggleOne = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  // Scope for bulk actions: selected rows, else all filtered rows.
  const bulkScope = () => {
    if (selected.size > 0) return rows.filter(r => selected.has(r.record_id));
    return filtered;
  };

  const applyDecision = (decision, override = {}) => {
    const scope = new Set(bulkScope().map(r => r.record_id));
    setRows(rows.map(r => scope.has(r.record_id)
      ? { ...r, decision, ...override }
      : r));
  };

  const applyPercent = () => {
    const pct = parseFloat(pctInput);
    if (isNaN(pct)) return;
    const scope = new Set(bulkScope().map(r => r.record_id));
    setRows(rows.map(r => {
      if (!scope.has(r.record_id)) return r;
      const basis = r.current_price;
      const custom = Math.round(basis * (1 + pct / 100) * 100) / 100;
      return { ...r, decision: "custom", custom_price: custom };
    }));
    setPctInput("");
  };

  const applyCustom = () => {
    const v = parseFloat(customInput);
    if (isNaN(v) || v <= 0) return;
    const scope = new Set(bulkScope().map(r => r.record_id));
    setRows(rows.map(r => scope.has(r.record_id)
      ? { ...r, decision: "custom", custom_price: v }
      : r));
    setCustomInput("");
  };

  const setRowDecision = (id, decision, customVal = null) => {
    setRows(rows.map(r => r.record_id === id
      ? { ...r, decision, custom_price: decision === "custom" ? customVal ?? r.custom_price : r.custom_price }
      : r));
  };

  // Summary counters
  const totals = useMemo(() => {
    const t = { total: rows.length, accept: 0, keep: 0, custom: 0, changed: 0, revenueDelta: 0 };
    rows.forEach(r => {
      t[r.decision]++;
      const { delta } = rowDelta(r);
      if (Math.abs(delta) > 0.005) t.changed++;
      t.revenueDelta += delta;
    });
    return t;
  }, [rows]);

  const submitBatch = async () => {
    if (!batch || rows.length === 0) return;
    setSubmitting(true);
    const batchId = `${batch.id}-${Date.now()}`;
    const changeRows = rows.filter(r => Math.abs(rowDelta(r).delta) > 0.005);

    try {
      await Promise.all(changeRows.map(r => {
        const f = finalPrice(r);
        return base44.entities.Proposal.create({
          type: "Price Change",
          status: "Under Review",
          submitted_by: "Current User",
          submitted_by_role: "Pricing Manager",
          customer_id:       r.customer_id,
          customer_name:     r.customer_name,
          customer_segment:  r.customer_segment,
          product_id:        r.product_id,
          product_name:      r.product_name,
          product_family:    r.product_family,
          region:            r.region,
          currency:          r.currency,
          current_price:     r.current_price,
          proposed_price:    f,
          valid_from:        batch.effective,
          justification:     `Batch intake from ${batch.label}${r.decision !== "accept" ? ` (manager decision: ${r.decision === "keep" ? "kept current" : "custom override"})` : ""}`,
          batch_id:          batchId,
          batch_name:        batch.label,
          batch_source:      batch.source,
        });
      }));

      await base44.entities.AuditLog.create({
        action_type: "Batch Price Intake Submitted",
        entity_type: "Proposal",
        entity_id: batchId,
        entity_name: batch.label,
        performed_by: "Current User",
        performed_by_role: "Pricing Manager",
        change_summary: `${changeRows.length} proposals submitted from ${batch.label} · ${totals.accept} accepted, ${totals.keep} kept, ${totals.custom} overridden`,
      });

      setSubmitResult({ count: changeRows.length, batchId });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Empty state ──────────────────────────────────────────────
  if (!batch) {
    return (
      <div className="p-6 max-w-screen-xl mx-auto space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>
              Pricing Execution
            </span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Price Updates</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            Ingest global price feeds, review line-by-line deltas against local pricing, and submit a batch of proposals for approval.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <Inbox className="w-4 h-4" style={{ color: NAVY }} />
            <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Available Intake Batches</h2>
          </div>
          <div className="space-y-2">
            {AVAILABLE_BATCHES.map(b => (
              <button key={b.id} onClick={() => loadBatch(b)} disabled={loading || activeRecords.length === 0}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 rounded-lg border border-gray-100 hover:border-blue-200 hover:bg-blue-50/40 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-gray-800">{b.label}</p>
                  <p className="text-xs text-gray-400 truncate">
                    Source: {b.source} · Effective: {b.effective} · Batch ID: {b.id}
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white flex-shrink-0" style={{ background: MAGENTA }}>
                  Load batch
                </span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-2 text-xs text-gray-400">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            <span>
              In production, new batches appear automatically when Global Pricing publishes a feed.
              Loading a batch does not commit changes — nothing is sent for approval until you submit.
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ── Staged batch ─────────────────────────────────────────────
  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>
              Pricing Execution
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ background: "#f3f4f6", color: "#374151" }}>
              Staging
            </span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>{batch.label}</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            {batch.source} · Effective {batch.effective} · {rows.length} records staged
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={resetBatch}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 bg-white">
            <RotateCcw className="w-3.5 h-3.5" /> Discard batch
          </button>
          <button onClick={submitBatch} disabled={submitting || totals.changed === 0 || submitResult}
            className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-lg disabled:opacity-40"
            style={{ background: MAGENTA }}>
            <Send className="w-4 h-4" />
            {submitting ? "Submitting…" : `Submit ${totals.changed} proposals`}
          </button>
        </div>
      </div>

      {submitResult && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-sm text-emerald-800">
              {submitResult.count} proposals submitted to the approvals queue.
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Batch ID <code className="font-mono">{submitResult.batchId}</code>. They now await review in the
              {" "}
              <Link to={createPageUrl("ApprovalsQueue")} className="underline font-semibold">Approvals Queue</Link>.
            </p>
          </div>
        </div>
      )}

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <SummaryTile label="Total lines" value={totals.total} />
        <SummaryTile label="Accept new"    value={totals.accept} accent="#059669" />
        <SummaryTile label="Keep current"  value={totals.keep}   accent="#6b7280" />
        <SummaryTile label="Custom"        value={totals.custom} accent={MAGENTA} />
        <SummaryTile label="Net delta vs current" value={`${totals.revenueDelta >= 0 ? "+" : ""}CAD ${totals.revenueDelta.toFixed(2)}/t`} accent={totals.revenueDelta >= 0 ? "#059669" : MAGENTA} />
        <SummaryTile label="Change rows"   value={totals.changed} sub="Will become proposals" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center gap-2 mb-3">
          <FilterIcon className="w-4 h-4" style={{ color: NAVY }} />
          <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Scope</h2>
          <span className="text-xs text-gray-400">
            ({filtered.length} of {rows.length} rows shown{selected.size > 0 ? ` · ${selected.size} selected` : ""})
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <LabeledSelect label="Family"    value={family}    onChange={setFamily}    options={FAMILIES} />
          <LabeledSelect label="Segment"   value={segment}   onChange={setSegment}   options={SEGMENTS} />
          <LabeledSelect label="Region"    value={region}    onChange={setRegion}    options={REGIONS} />
          <LabeledSelect label="Direction" value={direction} onChange={setDirection} options={DIRECTIONS} />
        </div>
      </div>

      {/* Bulk actions */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center gap-2 mb-2">
          <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Bulk actions</h2>
          <span className="text-xs text-gray-400">
            Applies to {selected.size > 0 ? `${selected.size} selected row(s)` : `all ${filtered.length} rows in current filter`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => applyDecision("accept")}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 bg-white">
            <CheckCircle className="w-3.5 h-3.5" /> Accept new
          </button>
          <button onClick={() => applyDecision("keep")}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 bg-white">
            <RotateCcw className="w-3.5 h-3.5" /> Keep current
          </button>
          <div className="flex items-center gap-1 border border-gray-200 rounded-lg bg-white overflow-hidden">
            <span className="text-xs text-gray-500 pl-3 flex items-center gap-1"><Percent className="w-3 h-3" />Adjust by</span>
            <input type="number" step="0.1" value={pctInput} onChange={e => setPctInput(e.target.value)}
              placeholder="+5"
              className="w-20 text-xs px-2 py-1.5 focus:outline-none text-gray-700" />
            <button onClick={applyPercent} disabled={!pctInput}
              className="text-xs font-semibold px-3 py-2 text-white disabled:opacity-40"
              style={{ background: NAVY }}>Apply %</button>
          </div>
          <div className="flex items-center gap-1 border border-gray-200 rounded-lg bg-white overflow-hidden">
            <span className="text-xs text-gray-500 pl-3 flex items-center gap-1"><Pencil className="w-3 h-3" />Set to</span>
            <input type="number" step="0.01" value={customInput} onChange={e => setCustomInput(e.target.value)}
              placeholder="CAD/t"
              className="w-24 text-xs px-2 py-1.5 focus:outline-none text-gray-700" />
            <button onClick={applyCustom} disabled={!customInput}
              className="text-xs font-semibold px-3 py-2 text-white disabled:opacity-40"
              style={{ background: NAVY }}>Apply</button>
          </div>
          {selected.size > 0 && (
            <button onClick={() => setSelected(new Set())}
              className="text-xs font-medium px-3 py-2 text-gray-500 hover:text-gray-700">
              Clear selection
            </button>
          )}
        </div>
      </div>

      {/* Diff table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-3 py-2.5 w-8">
                  <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered}
                    className="w-3.5 h-3.5" />
                </th>
                {["Customer", "Seg", "Product", "Family", "Current", "Incoming", "Δ CAD", "Δ %", "Decision", "Final"].map(h => (
                  <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-12 text-center text-xs text-gray-400">No rows match the current filter.</td></tr>
              ) : filtered.map(r => {
                const { delta, pct } = rowDelta(r);
                const f = finalPrice(r);
                const isSelected = selected.has(r.record_id);
                return (
                  <tr key={r.record_id} className={`border-t border-gray-50 ${isSelected ? "bg-blue-50/30" : "hover:bg-gray-50"}`}>
                    <td className="px-3 py-2.5">
                      <input type="checkbox" checked={isSelected} onChange={() => toggleOne(r.record_id)}
                        className="w-3.5 h-3.5" />
                    </td>
                    <td className="px-3 py-2.5 font-medium text-gray-800 whitespace-nowrap">{r.customer_name}</td>
                    <td className="px-3 py-2.5 text-xs text-gray-500">{r.customer_segment}</td>
                    <td className="px-3 py-2.5 text-xs text-gray-600 max-w-48 truncate">{r.product_name}</td>
                    <td className="px-3 py-2.5 text-xs text-gray-400 whitespace-nowrap">{r.product_family}</td>
                    <td className="px-3 py-2.5 text-gray-500 whitespace-nowrap">CAD {r.current_price.toFixed(2)}</td>
                    <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap font-medium">CAD {r.incoming_price.toFixed(2)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: Math.abs(delta) < 0.005 ? "#9ca3af" : delta > 0 ? "#059669" : MAGENTA }}>
                        <ChangeIcon delta={delta} />
                        {delta >= 0 ? "+" : ""}{delta.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-xs font-semibold"
                      style={{ color: Math.abs(pct) < 0.05 ? "#9ca3af" : pct > 0 ? "#059669" : MAGENTA }}>
                      {pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5">
                      <select value={r.decision}
                        onChange={e => setRowDecision(r.record_id, e.target.value, e.target.value === "custom" ? r.incoming_price : null)}
                        className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-700 focus:outline-none">
                        <option value="accept">Accept new</option>
                        <option value="keep">Keep current</option>
                        <option value="custom">Custom</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {r.decision === "custom" ? (
                        <input type="number" step="0.01" value={r.custom_price ?? ""}
                          onChange={e => setRowDecision(r.record_id, "custom", parseFloat(e.target.value) || 0)}
                          className="w-24 text-xs border border-gray-200 rounded px-2 py-1 focus:outline-none text-gray-800"
                          style={{ color: MAGENTA }} />
                      ) : (
                        <span className="font-bold" style={{ color: r.decision === "keep" ? "#6b7280" : NAVY }}>
                          CAD {f.toFixed(2)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Showing {filtered.length} of {rows.length} rows</span>
            <span className="flex items-center gap-3">
              <DecisionPill decision="accept" />
              <DecisionPill decision="keep" />
              <DecisionPill decision="custom" />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function LabeledSelect({ label, value, onChange, options }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1.5">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none bg-white text-gray-700">
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

function SummaryTile({ label, value, sub, accent }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
      <p className="text-xs text-gray-400 font-medium mb-1.5 leading-tight">{label}</p>
      <p className="text-xl font-bold leading-tight" style={{ color: accent || NAVY }}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}
