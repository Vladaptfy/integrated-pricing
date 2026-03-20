import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { AlertOctagon, CheckCircle, Clock, ChevronDown, ChevronRight, X } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const TEAL = "#0a7ea4";

const MOCK_EXCEPTIONS = [
  { id: "e1", customer: "Sunrise Livestock",   product: "Layer Hen Complete",  region: "Manitoba",       type: "Discount Override",      discount: 12, maxAllowed: 10, owner: "J. Morrison", expiryDate: "2026-04-30", status: "Active",   riskCAD: 4200,  reason: "Competitive threat from local supplier", daysLeft: 50 },
  { id: "e2", customer: "Northern Feeds Co",   product: "Mineral Premix Pro",  region: "Manitoba",       type: "Floor Price Exception",   discount: 12, maxAllowed: 10, owner: "K. Tremblay", expiryDate: "2026-03-31", status: "Expiring", riskCAD: 2800,  reason: "Trial period for new account acquisition", daysLeft: 20 },
  { id: "e3", customer: "Maritime Feeds Ltd",  product: "Broiler Grower 500",  region: "Atlantic",       type: "Discount Override",       discount: 10, maxAllowed: 8,  owner: "A. Schmidt",  expiryDate: "2026-05-15", status: "Active",   riskCAD: 1600,  reason: "Regional market conditions", daysLeft: 65 },
  { id: "e4", customer: "Heartland Farms",     product: "Swine Nursery Mix",   region: "Saskatchewan",   type: "Margin Exception",        discount: 10, maxAllowed: 8,  owner: "M. Dubois",   expiryDate: "2026-02-28", status: "Expired",  riskCAD: 900,   reason: "Legacy contract term", daysLeft: -11 },
  { id: "e5", customer: "Cedar Valley Farms",  product: "Beef Starter Pack",   region: "Ontario",        type: "Discount Override",       discount: 11, maxAllowed: 8,  owner: "J. Morrison", expiryDate: "2026-06-30", status: "Active",   riskCAD: 3100,  reason: "Volume commitment secured", daysLeft: 111 },
  { id: "e6", customer: "Valley Pork Ltd",     product: "Finisher Swine Mix",  region: "Quebec",         type: "Floor Price Exception",   discount: 9,  maxAllowed: 7,  owner: "K. Tremblay", expiryDate: "2026-03-15", status: "Expiring", riskCAD: 1800,  reason: "Market penetration", daysLeft: 4 },
];

const STATUS_FILTERS = ["All", "Active", "Expiring", "Expired"];

function statusStyle(s) {
  return s === "Active"   ? "bg-emerald-100 text-emerald-700"
    : s === "Expiring"  ? "bg-teal-50 text-teal-700"
    : "bg-red-100 text-red-700";
}

export default function ExceptionManagement() {
  const [filter, setFilter]   = useState("All");
  const [expanded, setExpanded] = useState(null);

  const filtered = filter === "All" ? MOCK_EXCEPTIONS : MOCK_EXCEPTIONS.filter(e => e.status === filter);
  const activeCount   = MOCK_EXCEPTIONS.filter(e => e.status === "Active").length;
  const expiringCount = MOCK_EXCEPTIONS.filter(e => e.status === "Expiring").length;
  const expiredCount  = MOCK_EXCEPTIONS.filter(e => e.status === "Expired").length;
  const totalRisk     = MOCK_EXCEPTIONS.filter(e => e.status !== "Expired").reduce((s, e) => s + e.riskCAD, 0);

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Governance</span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Exception Management</h1>
        <p className="text-sm text-gray-400 mt-0.5">Active pricing exceptions · expiry tracking · value at risk</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Active Exceptions",   value: activeCount,           color: NAVY,    sub: "Currently in force" },
          { label: "Expiring ≤30 Days",   value: expiringCount,         color: TEAL,   sub: "Need renewal decision" },
          { label: "Expired (Unresolved)",value: expiredCount,          color: MAGENTA, sub: "Require immediate close" },
          { label: "Total Value at Risk",  value: `CAD ${(totalRisk/1000).toFixed(1)}K`, color: MAGENTA, sub: "Annual margin exposure" },
        ].map(({ label, value, color, sub }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 flex-wrap">
        {STATUS_FILTERS.map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
            style={filter === s ? { background: NAVY, color: "#fff" } : { background: "#f3f4f6", color: "#6b7280" }}>
            {s}
            {s !== "All" && <span className="ml-1 opacity-60">({MOCK_EXCEPTIONS.filter(e => e.status === s).length})</span>}
          </button>
        ))}
      </div>

      {/* Exceptions list */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="divide-y divide-gray-50">
          {filtered.map(ex => {
            const isExp = expanded === ex.id;
            const isUrgent = ex.daysLeft < 14;
            return (
              <div key={ex.id}>
                <button className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 text-left"
                  onClick={() => setExpanded(isExp ? null : ex.id)}>
                  <div className={`p-2 rounded-lg flex-shrink-0 border ${ex.status==="Expired"?"bg-red-50 border-red-200":isUrgent?"bg-amber-50 border-amber-200":"bg-gray-50 border-gray-200"}`}>
                    <AlertOctagon className={`w-4 h-4 ${ex.status==="Expired"?"text-red-500":isUrgent?"text-amber-500":"text-gray-400"}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-0.5">
                      <p className="font-semibold text-sm text-gray-800">{ex.customer}</p>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusStyle(ex.status)}`}>{ex.status}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">{ex.type}</span>
                    </div>
                    <p className="text-xs text-gray-400">{ex.product} · {ex.region} · Owner: {ex.owner}</p>
                  </div>
                  <div className="hidden md:flex items-center gap-8 text-xs flex-shrink-0">
                    <div className="text-center">
                      <p className="font-bold" style={{ color: MAGENTA }}>{ex.discount}%</p>
                      <p className="text-gray-400">Applied</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-gray-500">{ex.maxAllowed}%</p>
                      <p className="text-gray-400">Policy max</p>
                    </div>
                    <div className="text-center">
                      <p className="font-bold" style={{ color: MAGENTA }}>CAD {(ex.riskCAD/1000).toFixed(1)}K</p>
                      <p className="text-gray-400">At risk</p>
                    </div>
                    <div className="text-center">
                      <p className={`font-bold ${ex.daysLeft < 0 ? "text-red-500" : ex.daysLeft < 14 ? "text-teal-600" : "text-gray-700"}`}>
                        {ex.daysLeft < 0 ? `${Math.abs(ex.daysLeft)}d overdue` : `${ex.daysLeft}d left`}
                      </p>
                      <p className="text-gray-400">{ex.expiryDate}</p>
                    </div>
                  </div>
                  {isExp ? <ChevronDown className="w-4 h-4 text-gray-300 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />}
                </button>
                {isExp && (
                  <div className="bg-gray-50 border-t border-gray-100 px-5 py-4">
                    <div className="bg-white rounded-lg border border-gray-100 p-3 mb-3">
                      <p className="text-xs font-semibold text-gray-600 mb-1">Reason for Exception</p>
                      <p className="text-xs text-gray-500">{ex.reason}</p>
                    </div>
                    <div className="flex gap-2">
                      <button className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#059669" }}>
                        Renew Exception
                      </button>
                      <button className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: MAGENTA }}>
                        Close Exception
                      </button>
                      <button className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 text-gray-600 bg-white">
                        Convert to Rule
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}