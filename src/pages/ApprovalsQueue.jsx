import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { CheckSquare, Clock, AlertTriangle, CheckCircle, X, ChevronDown, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";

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

  const handleAction = async (id, action) => {
    setSaving(id + action);
    const status = action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Under Review";
    await base44.entities.Proposal.update(id, { status, approved_by: "Pricing Manager", approved_date: new Date().toISOString().split("T")[0] });
    setSaving(null);
    load();
  };

  const riskLevel = (p) => {
    if (p.is_exception) return "High";
    const disc = p.proposed_discount_pct || p.current_discount_pct || 0;
    if (disc > 12) return "High";
    if (disc > 8)  return "Medium";
    return "Low";
  };

  const ageInDays = (p) => Math.round((new Date() - new Date(p.created_date)) / 86400000);

  const overdueCount = reviewable.filter(p => ageInDays(p) > 7).length;
  const highRiskCount = reviewable.filter(p => riskLevel(p) === "High").length;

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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Awaiting Review",   value: reviewable.length,    color: NAVY,     sub: "Total in queue" },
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
              {filtered.map(p => {
                const age  = ageInDays(p);
                const risk = riskLevel(p);
                const isBusy = saving?.startsWith(p.id);
                const isExpanded = expanded === p.id;
                const marginImpact = p.margin_impact_cad || 0;
                return (
                  <div key={p.id}>
                    <div className="flex items-center gap-4 px-5 py-4">
                      {/* Risk indicator */}
                      <div className={`p-2 rounded-lg flex-shrink-0 ${risk==="High"?"bg-red-50 border border-red-200":risk==="Medium"?"bg-teal-50 border border-teal-200":"bg-gray-50 border border-gray-200"}`}>
                        <AlertTriangle className={`w-4 h-4 ${risk==="High"?"text-red-500":risk==="Medium"?"text-amber-500":"text-gray-300"}`} />
                      </div>

                      {/* Main info */}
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

                      {/* Pricing */}
                      <div className="hidden md:block text-right flex-shrink-0 mr-2">
                        <p className="text-xs text-gray-400">Proposed</p>
                        <p className="font-bold text-sm" style={{ color: NAVY }}>CAD {p.proposed_price?.toLocaleString("en-CA")}</p>
                        {p.current_price && (
                          <p className="text-xs text-gray-400">vs CAD {p.current_price?.toLocaleString("en-CA")} current</p>
                        )}
                      </div>

                      {/* Impact */}
                      <div className="hidden lg:block text-right flex-shrink-0 mr-2">
                        <p className="text-xs text-gray-400">Margin Impact</p>
                        <p className={`font-semibold text-sm flex items-center justify-end gap-1 ${marginImpact>=0?"text-emerald-600":"text-red-500"}`}>
                          {marginImpact>=0?<TrendingUp className="w-3 h-3"/>:<TrendingDown className="w-3 h-3"/>}
                          {marginImpact>=0?"+":""}CAD {(Math.abs(marginImpact)/1000).toFixed(1)}K
                        </p>
                      </div>

                      {/* Stage */}
                      <div className="hidden md:block flex-shrink-0 mr-4">
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700">{p.status}</span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button onClick={() => handleAction(p.id, "approve")} disabled={isBusy}
                          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                          style={{ background: "#059669" }}>
                          <CheckCircle className="w-3.5 h-3.5" /> {isBusy?"…":"Approve"}
                        </button>
                        <button onClick={() => handleAction(p.id, "reject")} disabled={isBusy}
                          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                          style={{ background: MAGENTA }}>
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                        <button onClick={() => setExpanded(isExpanded ? null : p.id)}
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-400 hover:text-gray-600">
                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded detail */}
                    {isExpanded && (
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
              })}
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