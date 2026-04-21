import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { CheckSquare, Clock, AlertTriangle, CheckCircle, X, ChevronDown, ChevronRight, TrendingDown, TrendingUp, Layers } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const TEAL = "#0a7ea4";
const LIME = "#becd34";

function SlaIndicator({ days }) {
  const color = days > 14 ? "#dc2626" : days > 7 ? TEAL : "#059669";
  const label = days > 14 ? "Overdue" : days > 7 ? "Due soon" : "On track";
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
      <span className="text-xs" style={{ color }}>{days}d pending · {label}</span>
    </div>
  );
}

const STAGES = ["All", "Under Review", "Finance Review", "Manager Review"];

export default function ApprovalsQueue() {
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState("All");
  const [expanded, setExpanded]   = useState(null);
  const [saving, setSaving]       = useState(null);

  const load = () => base44.entities.Proposal.list("-created_date", 200)
    .then(setProposals).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const reviewable = proposals.filter(p => ["Under Review", "Finance Review"].includes(p.status));
  const filtered   = filter === "All" ? reviewable : reviewable.filter(p => p.status === filter);

  const riskLevel = (p) => {
    if (p.is_exception) return "High";
    const disc = p.proposed_discount_pct || p.current_discount_pct || 0;
    if (disc > 12) return "High";
    if (disc > 8)  return "Medium";
    return "Low";
  };

  const ageInDays = (p) => Math.round((new Date() - new Date(p.created_date)) / 86400000);

  // Group the filtered queue into batch cards + singleton rows, preserving queue order.
  const queueItems = useMemo(() => {
    const items = [];
    const batchIndex = new Map();
    filtered.forEach(p => {
      if (p.batch_id) {
        if (!batchIndex.has(p.batch_id)) {
          const batch = { kind: "batch", batch_id: p.batch_id, batch_name: p.batch_name, batch_source: p.batch_source, members: [] };
          batchIndex.set(p.batch_id, batch);
          items.push(batch);
        }
        batchIndex.get(p.batch_id).members.push(p);
      } else {
        items.push({ kind: "single", proposal: p });
      }
    });
    return items;
  }, [filtered]);

  const batchSummary = (b) => {
    let deltaSum = 0, maxPct = 0, highRisk = 0, customers = new Set(), families = new Set(), maxAge = 0;
    b.members.forEach(p => {
      const delta = (p.proposed_price || 0) - (p.current_price || 0);
      deltaSum += delta;
      const pct = p.current_price ? (delta / p.current_price) * 100 : 0;
      if (Math.abs(pct) > Math.abs(maxPct)) maxPct = pct;
      if (riskLevel(p) === "High") highRisk++;
      if (p.customer_name) customers.add(p.customer_name);
      if (p.product_family) families.add(p.product_family);
      const a = ageInDays(p);
      if (a > maxAge) maxAge = a;
    });
    return { deltaSum, maxPct, highRisk, customers: customers.size, families: [...families], maxAge };
  };

  const updateProposalStatus = async (id, action) => {
    const status = action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Under Review";
    await base44.entities.Proposal.update(id, {
      status,
      approved_by: "Pricing Manager",
      approved_date: new Date().toISOString().split("T")[0],
    });
  };

  const handleAction = async (id, action) => {
    setSaving(id + action);
    await updateProposalStatus(id, action);
    setSaving(null);
    load();
  };

  const handleBatchAction = async (batch, action) => {
    setSaving(`batch_${batch.batch_id}_${action}`);
    await Promise.all(batch.members.map(p => updateProposalStatus(p.id, action)));
    await base44.entities.AuditLog.create({
      action_type: action === "approve" ? "Batch Approved" : "Batch Rejected",
      entity_type: "ProposalBatch",
      entity_id: batch.batch_id,
      entity_name: batch.batch_name || batch.batch_id,
      performed_by: "Pricing Manager",
      performed_by_role: "Pricing Manager",
      change_summary: `${batch.members.length} proposals ${action === "approve" ? "approved" : "rejected"} as a batch`,
    });
    setSaving(null);
    load();
  };

  const overdueCount = reviewable.filter(p => ageInDays(p) > 7).length;
  const highRiskCount = reviewable.filter(p => riskLevel(p) === "High").length;
  const batchCount = queueItems.filter(i => i.kind === "batch").length;

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Pricing Execution</span>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Approvals Queue</h1>
            <p className="text-sm text-gray-400 mt-0.5">Proposals awaiting pricing approval · SLA: 5 business days</p>
          </div>
          <Link to={createPageUrl("Proposals")} className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-lg text-white" style={{ background: MAGENTA }}>
            + New Proposal
          </Link>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Awaiting Review",   value: reviewable.length,    color: NAVY,     sub: "Total in queue" },
          { label: "Batches",           value: batchCount,           color: batchCount>0?NAVY:"#9ca3af", sub: "Reviewable as a unit" },
          { label: "Overdue (>7d)",     value: overdueCount,         color: overdueCount>0?"#dc2626":NAVY, sub: "Past SLA target" },
          { label: "High Risk",         value: highRiskCount,        color: highRiskCount>0?MAGENTA:NAVY,  sub: "Exceptions / deep discounts" },
          { label: "Approved This Month",value: proposals.filter(p=>p.status==="Approved").length, color: "#059669", sub: "Ready to publish" },
        ].map(({ label, value, color, sub }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-2xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Status tabs */}
      <div className="flex gap-1.5 flex-wrap">
        {STAGES.map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
            style={filter === s ? { background: NAVY, color: "#fff" } : { background: "#f3f4f6", color: "#6b7280" }}>
            {s}
            {s !== "All" && <span className="ml-1 opacity-60">({reviewable.filter(p => p.status === s).length})</span>}
          </button>
        ))}
      </div>

      {/* Queue */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3">{Array(4).fill(0).map((_,i)=><div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse"/>)}</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <CheckCircle className="w-10 h-10 mx-auto mb-3 text-emerald-400" />
              <p className="text-gray-500 font-medium">Queue is clear</p>
              <p className="text-xs text-gray-400 mt-1">No proposals awaiting review</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {queueItems.map(item => item.kind === "batch"
                ? <BatchCard key={item.batch_id} batch={item} summary={batchSummary(item)}
                    expanded={expanded === `batch_${item.batch_id}`}
                    onToggle={() => setExpanded(expanded === `batch_${item.batch_id}` ? null : `batch_${item.batch_id}`)}
                    onBatchAction={handleBatchAction} onItemAction={handleAction}
                    saving={saving} riskLevel={riskLevel} ageInDays={ageInDays} />
                : <SingleRow key={item.proposal.id} p={item.proposal}
                    expanded={expanded === item.proposal.id}
                    onToggle={() => setExpanded(expanded === item.proposal.id ? null : item.proposal.id)}
                    onAction={handleAction} saving={saving} riskLevel={riskLevel} ageInDays={ageInDays} />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Recently Decided */}
      {proposals.filter(p=>["Approved","Rejected"].includes(p.status)).length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-50">
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Recently Decided</h3>
          </div>
          <div className="divide-y divide-gray-50">
            {proposals.filter(p=>["Approved","Rejected"].includes(p.status)).slice(0,5).map(p => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-xs font-semibold text-gray-800">{p.customer_name} — {p.product_name}</p>
                  <p className="text-xs text-gray-400">{p.approved_by || p.reviewed_by || "System"}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p.status==="Approved"?"bg-emerald-100 text-emerald-700":"bg-red-100 text-red-600"}`}>{p.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SingleRow({ p, expanded, onToggle, onAction, saving, riskLevel, ageInDays }) {
  const age  = ageInDays(p);
  const risk = riskLevel(p);
  const isBusy = saving?.startsWith(p.id);
  const marginImpact = p.margin_impact_cad || 0;
  return (
    <div>
      <div className="flex items-center gap-4 px-5 py-4">
        <div className={`p-2 rounded-lg flex-shrink-0 ${risk==="High"?"bg-red-50 border border-red-200":risk==="Medium"?"bg-teal-50 border border-teal-200":"bg-gray-50 border border-gray-200"}`}>
          <AlertTriangle className={`w-4 h-4 ${risk==="High"?"text-red-500":risk==="Medium"?"text-amber-500":"text-gray-300"}`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="font-semibold text-sm text-gray-800">{p.customer_name}</p>
            <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${risk==="High"?"bg-red-100 text-red-700":risk==="Medium"?"bg-teal-50 text-teal-700":"bg-gray-100 text-gray-500"}`}>{risk} Risk</span>
            {p.is_exception && <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">Exception</span>}
            {p.is_tender && <span className="text-xs px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700">Tender</span>}
          </div>
          <p className="text-xs text-gray-500">{p.product_name} · {p.type}</p>
          <SlaIndicator days={age} />
        </div>
        <div className="hidden md:block text-right flex-shrink-0 mr-2">
          <p className="text-xs text-gray-400">Proposed</p>
          <p className="font-bold text-sm" style={{ color: NAVY }}>CAD {p.proposed_price?.toLocaleString("en-CA")}</p>
          {p.current_price && (
            <p className="text-xs text-gray-400">vs CAD {p.current_price?.toLocaleString("en-CA")} current</p>
          )}
        </div>
        <div className="hidden lg:block text-right flex-shrink-0 mr-2">
          <p className="text-xs text-gray-400">Margin Impact</p>
          <p className={`font-semibold text-sm flex items-center justify-end gap-1 ${marginImpact>=0?"text-emerald-600":"text-red-500"}`}>
            {marginImpact>=0?<TrendingUp className="w-3 h-3"/>:<TrendingDown className="w-3 h-3"/>}
            {marginImpact>=0?"+":""}CAD {(Math.abs(marginImpact)/1000).toFixed(1)}K
          </p>
        </div>
        <div className="hidden md:block flex-shrink-0 mr-4">
          <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700">{p.status}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={() => onAction(p.id, "approve")} disabled={isBusy}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
            style={{ background: "#059669" }}>
            <CheckCircle className="w-3.5 h-3.5" /> {isBusy?"…":"Approve"}
          </button>
          <button onClick={() => onAction(p.id, "reject")} disabled={isBusy}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
            style={{ background: MAGENTA }}>
            <X className="w-3.5 h-3.5" /> Reject
          </button>
          <button onClick={onToggle}
            className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-gray-600">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="bg-gray-50 border-t border-gray-100 px-5 py-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs mb-3">
            {[
              ["Customer Segment", p.customer_segment || "—"],
              ["Product Family",   p.product_family || "—"],
              ["Discount %",       `${p.proposed_discount_pct || "—"}%`],
              ["Projected Margin", `${p.projected_margin_pct || "—"}%`],
              ["Valid From",       p.valid_from || "—"],
              ["Valid To",         p.valid_to || "—"],
              ["Submitted By",     p.submitted_by || "—"],
              ["Region",           p.region || "—"],
            ].map(([k, v]) => (
              <div key={k} className="bg-white rounded-lg border border-gray-100 p-2.5">
                <p className="text-gray-400 mb-0.5">{k}</p>
                <p className="font-semibold text-gray-700">{v}</p>
              </div>
            ))}
          </div>
          {p.justification && (
            <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
              <p className="text-xs font-semibold text-blue-700 mb-0.5">Justification</p>
              <p className="text-xs text-blue-600">{p.justification}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BatchCard({ batch, summary, expanded, onToggle, onBatchAction, onItemAction, saving, riskLevel, ageInDays }) {
  const approveKey = `batch_${batch.batch_id}_approve`;
  const rejectKey  = `batch_${batch.batch_id}_reject`;
  const isBusy = saving === approveKey || saving === rejectKey;
  const count = batch.members.length;
  const deltaColor = summary.deltaSum >= 0 ? "#059669" : MAGENTA;
  return (
    <div>
      <div className="flex items-center gap-4 px-5 py-4">
        <div className="p-2 rounded-lg flex-shrink-0 border" style={{ background: "#eef2ff", borderColor: "#c7d2fe" }}>
          <Layers className="w-4 h-4" style={{ color: NAVY }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="font-semibold text-sm text-gray-800">{batch.batch_name || batch.batch_id}</p>
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full text-white" style={{ background: NAVY }}>
              Batch · {count} proposal{count === 1 ? "" : "s"}
            </span>
            {summary.highRisk > 0 && (
              <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">
                {summary.highRisk} high-risk
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500">
            {batch.batch_source || "—"} · {summary.customers} customer{summary.customers === 1 ? "" : "s"}
            {summary.families.length > 0 && ` · ${summary.families.slice(0, 3).join(", ")}${summary.families.length > 3 ? `, +${summary.families.length - 3}` : ""}`}
          </p>
          <SlaIndicator days={summary.maxAge} />
        </div>
        <div className="hidden md:block text-right flex-shrink-0 mr-2">
          <p className="text-xs text-gray-400">Net Δ CAD/t</p>
          <p className="font-bold text-sm" style={{ color: deltaColor }}>
            {summary.deltaSum >= 0 ? "+" : ""}CAD {summary.deltaSum.toFixed(2)}
          </p>
          <p className="text-xs text-gray-400">max {summary.maxPct >= 0 ? "+" : ""}{summary.maxPct.toFixed(1)}%</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={() => onBatchAction(batch, "approve")} disabled={isBusy}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
            style={{ background: "#059669" }}>
            <CheckCircle className="w-3.5 h-3.5" /> {saving === approveKey ? "…" : `Approve all (${count})`}
          </button>
          <button onClick={() => onBatchAction(batch, "reject")} disabled={isBusy}
            className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
            style={{ background: MAGENTA }}>
            <X className="w-3.5 h-3.5" /> {saving === rejectKey ? "…" : "Reject all"}
          </button>
          <button onClick={onToggle}
            className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-gray-600"
            title={expanded ? "Collapse batch" : "Review line by line"}>
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="bg-gray-50 border-t border-gray-100 px-5 py-3">
          <p className="text-xs font-semibold text-gray-500 mb-2">Line items — review or act individually</p>
          <div className="overflow-x-auto bg-white rounded-lg border border-gray-100">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50">
                  {["Customer", "Seg", "Product", "Current", "Proposed", "Δ %", "Risk", "Actions"].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {batch.members.map(p => {
                  const cur = p.current_price || 0;
                  const prop = p.proposed_price || 0;
                  const pct = cur > 0 ? ((prop - cur) / cur) * 100 : 0;
                  const r = riskLevel(p);
                  const busy = saving?.startsWith(p.id);
                  return (
                    <tr key={p.id} className="border-t border-gray-50 hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium text-gray-800 whitespace-nowrap">{p.customer_name}</td>
                      <td className="px-3 py-2 text-gray-500">{p.customer_segment || "—"}</td>
                      <td className="px-3 py-2 text-gray-600 max-w-48 truncate">{p.product_name}</td>
                      <td className="px-3 py-2 text-gray-500 whitespace-nowrap">CAD {cur.toFixed(2)}</td>
                      <td className="px-3 py-2 font-semibold whitespace-nowrap" style={{ color: NAVY }}>CAD {prop.toFixed(2)}</td>
                      <td className="px-3 py-2 font-semibold whitespace-nowrap"
                        style={{ color: Math.abs(pct) < 0.05 ? "#9ca3af" : pct > 0 ? "#059669" : MAGENTA }}>
                        {pct >= 0 ? "+" : ""}{pct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-2">
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${r==="High"?"bg-red-100 text-red-700":r==="Medium"?"bg-teal-50 text-teal-700":"bg-gray-100 text-gray-500"}`}>{r}</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button onClick={() => onItemAction(p.id, "approve")} disabled={busy}
                            className="text-xs font-semibold px-2 py-1 rounded text-white disabled:opacity-50" style={{ background: "#059669" }}>
                            {busy ? "…" : "Approve"}
                          </button>
                          <button onClick={() => onItemAction(p.id, "reject")} disabled={busy}
                            className="text-xs font-semibold px-2 py-1 rounded text-white disabled:opacity-50" style={{ background: MAGENTA }}>
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {batch.members[0]?.justification && (
            <div className="mt-3 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
              <p className="text-xs font-semibold text-blue-700 mb-0.5">Batch justification</p>
              <p className="text-xs text-blue-600">{batch.members[0].justification}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}