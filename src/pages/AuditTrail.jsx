import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Search, Filter, Clock, Download, ChevronRight } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";

const ACTION_COLORS = {
  "Price Created": "bg-emerald-100 text-emerald-700",
  "Price Updated": "bg-blue-100 text-blue-700",
  "Price Approved": "bg-emerald-100 text-emerald-700",
  "Price Rejected": "bg-red-100 text-red-700",
  "Price Published": "bg-purple-100 text-purple-700",
  "Rule Changed": "bg-amber-100 text-amber-700",
  "Proposal Submitted": "bg-blue-100 text-blue-700",
  "Proposal Withdrawn": "bg-gray-100 text-gray-700",
  "Exception Granted": "bg-orange-100 text-orange-700",
  "Login": "bg-gray-100 text-gray-500",
};

const ACTION_TYPES = ["All Actions", "Price Created", "Price Updated", "Price Approved", "Price Rejected", "Price Published", "Rule Changed", "Proposal Submitted", "Exception Granted"];
const ENTITY_TYPES = ["All Entities", "PriceRecord", "Proposal", "BusinessRule", "Customer", "Product"];

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("All Actions");
  const [entityFilter, setEntityFilter] = useState("All Entities");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 500).then(setLogs).finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = !q || l.entity_name?.toLowerCase().includes(q) || l.performed_by?.toLowerCase().includes(q) || l.change_summary?.toLowerCase().includes(q);
    const matchAction = actionFilter === "All Actions" || l.action_type === actionFilter;
    const matchEntity = entityFilter === "All Entities" || l.entity_type === entityFilter;
    return matchSearch && matchAction && matchEntity;
  });

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) + " " +
      d.toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Audit Trail</h1>
          <p className="text-sm text-gray-400">Complete record of all pricing actions and changes</p>
        </div>
        <button className="flex items-center gap-2 text-sm font-medium text-gray-600 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50">
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-5">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by entity, user, or summary…"
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none" />
        </div>
        <select value={actionFilter} onChange={e => setActionFilter(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-600 focus:outline-none">
          {ACTION_TYPES.map(a => <option key={a}>{a}</option>)}
        </select>
        <select value={entityFilter} onChange={e => setEntityFilter(e.target.value)}
          className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-600 focus:outline-none">
          {ENTITY_TYPES.map(e => <option key={e}>{e}</option>)}
        </select>
        <span className="self-center text-xs text-gray-400 ml-auto">{filtered.length} entries</span>
      </div>

      <div className="flex gap-5">
        {/* Log list */}
        <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array(8).fill(0).map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Clock className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No audit entries found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map(log => (
                <div key={log.id}
                  onClick={() => setSelected(selected?.id === log.id ? null : log)}
                  className={`flex items-start gap-4 px-5 py-3.5 cursor-pointer hover:bg-gray-50 transition-colors ${selected?.id === log.id ? "bg-blue-50/50" : ""}`}>
                  {/* Timeline dot */}
                  <div className="flex flex-col items-center pt-1">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: MAGENTA }} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ACTION_COLORS[log.action_type] || "bg-gray-100 text-gray-600"}`}>
                        {log.action_type}
                      </span>
                      <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{log.entity_type}</span>
                    </div>
                    <p className="text-sm text-gray-700 mt-1 font-medium">{log.entity_name || log.change_summary}</p>
                    {log.change_summary && log.entity_name && (
                      <p className="text-xs text-gray-400">{log.change_summary}</p>
                    )}
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-medium text-gray-600">{log.performed_by}</p>
                    <p className="text-xs text-gray-400">{log.performed_by_role}</p>
                    <p className="text-xs text-gray-300 mt-0.5">{formatDate(log.created_date)}</p>
                  </div>
                  <ChevronRight className={`w-3.5 h-3.5 text-gray-300 self-center flex-shrink-0 transition-transform ${selected?.id === log.id ? "rotate-90" : ""}`} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-72 flex-shrink-0 bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4 self-start sticky top-6">
            <h3 className="font-bold text-sm" style={{ color: NAVY }}>Entry Detail</h3>
            <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${ACTION_COLORS[selected.action_type] || "bg-gray-100 text-gray-600"}`}>
              {selected.action_type}
            </span>
            <div className="space-y-2 text-sm">
              {[
                ["Entity", `${selected.entity_type}: ${selected.entity_name}`],
                ["Performed By", selected.performed_by],
                ["Role", selected.performed_by_role],
                ["Timestamp", formatDate(selected.created_date)],
                ["Region", selected.region],
              ].map(([k, v]) => v && (
                <div key={k}>
                  <p className="text-xs text-gray-400">{k}</p>
                  <p className="font-medium text-gray-700">{v}</p>
                </div>
              ))}
            </div>
            {selected.old_value && (
              <div>
                <p className="text-xs text-gray-400 mb-1">Before</p>
                <p className="text-sm font-mono bg-red-50 text-red-700 rounded px-2 py-1.5">{selected.old_value}</p>
              </div>
            )}
            {selected.new_value && (
              <div>
                <p className="text-xs text-gray-400 mb-1">After</p>
                <p className="text-sm font-mono bg-emerald-50 text-emerald-700 rounded px-2 py-1.5">{selected.new_value}</p>
              </div>
            )}
            {selected.justification && (
              <div>
                <p className="text-xs text-gray-400 mb-1">Justification</p>
                <p className="text-sm text-gray-600 bg-gray-50 rounded p-2">{selected.justification}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}