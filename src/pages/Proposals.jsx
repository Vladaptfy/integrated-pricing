import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/ui/StatusBadge";
import ProposalEngineDrawer from "@/components/proposals/ProposalEngineDrawer";
import {
  Plus, Search, X, CheckCircle, XCircle, MessageSquare,
  ChevronDown, ChevronUp, Filter
} from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";

const STATUSES = ["All", "Draft", "Under Review", "Approved", "Rejected", "Published", "Effective"];
const TYPES = ["All Types", "Price Change", "New Price", "Exception Request", "Tender"];

export default function Proposals() {
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [showDrawer, setShowDrawer] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editProposal, setEditProposal] = useState(null);
  const [reviewComment, setReviewComment] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const load = () => {
    base44.entities.Proposal.list("-created_date", 200).then(setProposals).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = proposals.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.customer_name?.toLowerCase().includes(q) || p.product_name?.toLowerCase().includes(q) || p.proposal_number?.toLowerCase().includes(q);
    const matchStatus = statusFilter === "All" || p.status === statusFilter;
    const matchType = typeFilter === "All Types" || p.type === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  const handleAction = async (proposal, action) => {
    setActionLoading(true);
    const updates = {
      Approve: { status: "Approved", approved_by: "Current User", approved_date: new Date().toISOString().split("T")[0], reviewer_comments: reviewComment },
      Reject: { status: "Rejected", reviewer_comments: reviewComment },
      Publish: { status: "Published" },
      MakeEffective: { status: "Effective" },
    };
    await base44.entities.Proposal.update(proposal.id, updates[action]);

    // When a proposal becomes Effective, write the local_price_adjustment back to the matching PriceRecord(s)
    if (action === "MakeEffective" && proposal.proposed_price != null) {
      const matchingRecords = await base44.entities.PriceRecord.filter({
        customer_id: proposal.customer_id,
        product_id: proposal.product_id,
        status: "Active",
      });
      // Fallback: match by name if IDs are absent
      const records = matchingRecords.length > 0
        ? matchingRecords
        : await base44.entities.PriceRecord.filter({ customer_name: proposal.customer_name, product_name: proposal.product_name, status: "Active" });

      for (const record of records) {
        const adjustment = proposal.proposed_price - record.net_price;
        await base44.entities.PriceRecord.update(record.id, {
          net_price: proposal.proposed_price,
          local_price_adjustment: adjustment,
        });
      }
    }

    await base44.entities.AuditLog.create({
      action_type: action === "Approve" ? "Price Approved" : action === "Reject" ? "Price Rejected" : action === "MakeEffective" ? "Price Published" : "Price Published",
      entity_type: "Proposal",
      entity_id: proposal.id,
      entity_name: `${proposal.customer_name} – ${proposal.product_name}`,
      performed_by: "Current User",
      performed_by_role: "Pricing Manager",
      change_summary: action === "MakeEffective"
        ? `Proposal ${proposal.proposal_number} made effective – local adjustment applied to Price List`
        : `Proposal ${proposal.proposal_number} ${action.toLowerCase()}d`,
      justification: reviewComment,
    });
    setReviewComment("");
    setSelected(null);
    setActionLoading(false);
    load();
  };

  const pendingCount = proposals.filter(p => p.status === "Under Review").length;

  return (
    <div className="flex h-full">
      {showDrawer && (
        <ProposalEngineDrawer
          editProposal={editProposal}
          onClose={() => { setShowDrawer(false); setEditProposal(null); }}
          onSubmitted={() => { setShowDrawer(false); setEditProposal(null); load(); }}
        />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 p-6">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Proposals</h1>
            <p className="text-sm text-gray-400">Price change requests, exceptions & tenders</p>
          </div>
          <button onClick={() => setShowDrawer(true)}
            className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-lg"
            style={{ background: MAGENTA }}>
            <Plus className="w-4 h-4" /> New Proposal
          </button>
        </div>

        {/* Status tabs */}
        <div className="flex gap-1 mt-4 mb-3 flex-wrap">
          {STATUSES.map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${statusFilter === s ? "text-white" : "text-gray-500 hover:text-gray-700 bg-gray-100"}`}
              style={statusFilter === s ? { background: NAVY } : {}}>
              {s}
              {s === "Under Review" && pendingCount > 0 && (
                <span className="ml-1.5 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search customer, product, proposal #…"
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none" />
          </div>
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-600 focus:outline-none">
            {TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
          <span className="ml-auto self-center text-xs text-gray-400">{filtered.length} proposals</span>
        </div>

        {/* Table */}
        <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50">
              <tr>
                {["#", "Type", "Customer", "Product", "Current", "Proposed", "Δ Margin", "Submitted By", "Status", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={10}><div className="h-10 bg-gray-50 animate-pulse m-2 rounded" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-gray-400">No proposals found</td></tr>
              ) : filtered.map(p => {
                const marginDelta = (p.projected_margin_pct || 0) - (p.current_margin_pct || 0);
                return (
                  <tr key={p.id}
                    onClick={() => setSelected(selected?.id === p.id ? null : p)}
                    className={`border-t border-gray-50 cursor-pointer hover:bg-blue-50/40 transition-colors ${selected?.id === p.id ? "bg-blue-50/60" : ""}`}>
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">{p.proposal_number || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{p.type}</span>
                      {p.is_exception && <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">EXC</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-800">{p.customer_name}</div>
                      <div className="text-xs text-gray-400">{p.customer_segment}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-700">{p.product_name}</div>
                      <div className="text-xs text-gray-400">{p.product_group_l1}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-500">CAD {p.current_price?.toLocaleString("en-CA") || "—"}</td>
                    <td className="px-4 py-3 font-bold" style={{ color: NAVY }}>CAD {p.proposed_price?.toLocaleString("en-CA")}</td>
                    <td className="px-4 py-3">
                      <span className={`font-medium text-xs ${marginDelta >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {marginDelta >= 0 ? "+" : ""}{marginDelta.toFixed(1)}pp
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{p.submitted_by || "—"}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3">
                      {selected?.id === p.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 flex-shrink-0 bg-white border-l border-gray-100 overflow-y-auto p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base" style={{ color: NAVY }}>Proposal Detail</h2>
            <button onClick={() => setSelected(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <StatusBadge status={selected.status} />

          <div className="space-y-2 text-sm">
            {[
              ["Proposal #", selected.proposal_number],
              ["Type", selected.type],
              ["Customer", selected.customer_name],
              ["Segment", selected.customer_segment],
              ["Product", selected.product_name],
              ["Product Group", selected.product_group_l1],
              ["Species", selected.species_l1],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <span className="text-gray-400">{k}</span>
                <span className="font-medium text-gray-800 text-right max-w-40 truncate">{v || "—"}</span>
              </div>
            ))}
          </div>

          <div className="bg-gray-50 rounded-lg p-3 space-y-1.5 text-sm">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Pricing</p>
            <div className="flex justify-between"><span className="text-gray-500">Current</span><span>CAD {selected.current_price?.toLocaleString("en-CA") || "—"}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Proposed</span><span className="font-bold" style={{ color: NAVY }}>CAD {selected.proposed_price?.toLocaleString("en-CA")}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Discount</span><span>{selected.proposed_discount_pct}%</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Projected Margin</span>
              <span className={`font-bold ${(selected.projected_margin_pct || 0) >= 30 ? "text-emerald-600" : "text-amber-600"}`}>{selected.projected_margin_pct?.toFixed(1)}%</span>
            </div>
            <div className="flex justify-between"><span className="text-gray-500">Revenue Impact</span>
              <span className={(selected.revenue_impact_cad || 0) >= 0 ? "text-emerald-600" : "text-red-500"}>
                {(selected.revenue_impact_cad || 0) >= 0 ? "+" : ""}CAD {(selected.revenue_impact_cad || 0)?.toLocaleString("en-CA")}
              </span>
            </div>
          </div>

          {selected.exceptions_triggered?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Exceptions Triggered</p>
              {selected.exceptions_triggered.map((e, i) => (
                <div key={i} className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded px-2 py-1 mb-1">{e}</div>
              ))}
            </div>
          )}

          {selected.justification && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Justification</p>
              <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{selected.justification}</p>
            </div>
          )}

          {/* Actions */}
          {selected.status === "Under Review" && (
            <div className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Review Action</p>
              <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={3}
                placeholder="Add comment (optional)…"
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none resize-none" />
              <div className="flex gap-2">
                <button onClick={() => handleAction(selected, "Approve")} disabled={actionLoading}
                  className="flex-1 flex items-center justify-center gap-1.5 text-sm font-semibold text-white py-2 rounded-lg disabled:opacity-40"
                  style={{ background: "#10b981" }}>
                  <CheckCircle className="w-4 h-4" /> Approve
                </button>
                <button onClick={() => handleAction(selected, "Reject")} disabled={actionLoading}
                  className="flex-1 flex items-center justify-center gap-1.5 text-sm font-semibold text-white py-2 rounded-lg disabled:opacity-40"
                  style={{ background: "#ef4444" }}>
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </div>
            </div>
          )}

          {selected.status === "Approved" && (
            <button onClick={() => handleAction(selected, "Publish")} disabled={actionLoading}
              className="w-full text-sm font-semibold text-white py-2 rounded-lg"
              style={{ background: NAVY }}>
              Publish Price
            </button>
          )}

          {selected.status === "Published" && (
            <button onClick={() => handleAction(selected, "MakeEffective")} disabled={actionLoading}
              className="w-full text-sm font-semibold text-white py-2 rounded-lg"
              style={{ background: "#7c3aed" }}>
              Mark Effective
            </button>
          )}

          {selected.reviewer_comments && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Reviewer Comments</p>
              <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 flex gap-2">
                <MessageSquare className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                {selected.reviewer_comments}
              </p>
            </div>
          )}

          {selected.approved_by && (
            <div className="text-xs text-gray-400">
              {selected.status === "Approved" || selected.status === "Published" ? "Approved" : "Reviewed"} by <strong>{selected.approved_by}</strong> on {selected.approved_date}
            </div>
          )}
        </div>
      )}
    </div>
  );
}