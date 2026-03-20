import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
// imports ok
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  Zap, CheckSquare, Target, AlertOctagon, Clock, ChevronRight,
  AlertTriangle, CheckCircle, TrendingUp, FileText, Shield, Bell
} from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const TEAL = "#0a7ea4";
const LIME = "#becd34";

const MOCK_RULE_BREACHES = [
  { id: "b1", rule: "Min Margin Floor 28%",       customer: "Sunrise Livestock",    product: "Layer Hen Complete",  impact: "CAD 4.2K",  severity: "High",   age: 3 },
  { id: "b2", rule: "Max Discount 10% Standard",  customer: "Northern Feeds Co",    product: "Mineral Premix Pro",  impact: "CAD 2.8K",  severity: "High",   age: 7 },
  { id: "b3", rule: "Key Account Discount ≤8%",   customer: "Maritime Feeds Ltd",   product: "Broiler Grower 500", impact: "CAD 1.6K",  severity: "Medium", age: 2 },
  { id: "b4", rule: "Strategic Floor Price",       customer: "Heartland Farms",      product: "Swine Nursery Mix",  impact: "CAD 0.9K",  severity: "Low",    age: 12 },
];

const MOCK_COHERENCE_ALERTS = [
  { id: "c1", label: "Poultry — Cross-Customer Price Gap",   detail: "35% spread between Seg-A and Seg-D for identical SKU",    impact: "CAD 52K",  severity: "High",   page: "PricingCoherence" },
  { id: "c2", label: "Swine — Discount Inconsistency",       detail: "3 customers in same segment receiving different discounts", impact: "CAD 31K",  severity: "High",   page: "PricingCoherence" },
  { id: "c3", label: "Dairy — Below-Floor Net Price",        detail: "Ontario Dairy Group net price below product floor price",  impact: "CAD 18K",  severity: "Medium", page: "PricingCoherence" },
  { id: "c4", label: "Minerals — Regional Price Outlier",    detail: "Atlantic region pricing 22% below national average",       impact: "CAD 12K",  severity: "Low",    page: "PricingCoherence" },
];

function PriorityBadge({ level }) {
  const c = level === "High" ? "bg-red-100 text-red-700" : level === "Medium" ? "bg-teal-50 text-teal-700" : "bg-gray-100 text-gray-500";
  return <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${c}`}>{level}</span>;
}

function AgeBadge({ days }) {
  const c = days > 10 ? "text-red-500" : days > 5 ? "text-teal-600" : "text-gray-400";
  return <span className={`text-xs font-medium ${c}`}>{days}d ago</span>;
}

const TABS = ["All", "Approvals", "Coherence Alerts", "Rule Breaches", "Expiring"];

export default function ActionCenter() {
  const [proposals, setProposals]     = useState([]);
  const [priceRecords, setPriceRecords] = useState([]);
  const [promotions, setPromotions]   = useState([]);
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState("All");

  useEffect(() => {
    Promise.all([
      base44.entities.Proposal.list("-created_date", 100),
      base44.entities.PriceRecord.list("-valid_to", 200),
      base44.entities.Promotion.list("-end_date", 50),
    ]).then(([p, pr, promo]) => {
      setProposals(p); setPriceRecords(pr); setPromotions(promo);
    }).finally(() => setLoading(false));
  }, []);

  const pending    = proposals.filter(p => p.status === "Under Review");
  const expiring   = priceRecords.filter(p => {
    if (!p.valid_to || p.status !== "Active") return false;
    return (new Date(p.valid_to) - new Date()) / 86400000 <= 30;
  });
  const expiringPromos = promotions.filter(p => {
    if (p.status !== "Active" || !p.end_date) return false;
    return (new Date(p.end_date) - new Date()) / 86400000 <= 14;
  });

  const totalActions = pending.length + MOCK_RULE_BREACHES.filter(b=>b.severity==="High").length + expiring.length;

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Overview</span>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: NAVY }}>
              <Zap className="w-6 h-6" style={{ color: MAGENTA }} /> Action Center
            </h1>
            <p className="text-sm text-gray-400 mt-0.5">All items requiring attention · Pricing team inbox</p>
          </div>
          <div className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: totalActions > 5 ? MAGENTA : NAVY }}>
            {totalActions} items need action
          </div>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Approvals Pending",  value: pending.length,                   icon: FileText,     color: MAGENTA, link: "ApprovalsQueue" },
          { label: "High Rule Breaches", value: MOCK_RULE_BREACHES.filter(b=>b.severity==="High").length, icon: Shield, color: "#dc2626", link: "PricingCoherence" },
          { label: "Prices Expiring",    value: expiring.length,                  icon: Clock,        color: TEAL,   link: "PriceList" },
          { label: "Coherence Alerts",    value: MOCK_COHERENCE_ALERTS.filter(a=>a.severity==="High").length, icon: AlertTriangle, color: "#d97706", link: "PricingCoherence" },
        ].map(({ label, value, icon: Icon, color, link }) => (
          <Link key={label} to={createPageUrl(link)} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3">
            <div className="p-2.5 rounded-xl flex-shrink-0" style={{ background: color + "18" }}>
              <Icon className="w-5 h-5" style={{ color }} />
            </div>
            <div>
              <p className="text-2xl font-bold" style={{ color }}>{value}</p>
              <p className="text-xs text-gray-400">{label}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {TABS.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            style={activeTab === t ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
            {t}
          </button>
        ))}
      </div>

      {/* Approvals Section */}
      {(activeTab === "All" || activeTab === "Approvals") && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: MAGENTA }} />
              <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Proposals Awaiting Approval</h2>
              {pending.length > 0 && <span className="text-xs px-2 py-0.5 rounded-full text-white" style={{ background: MAGENTA }}>{pending.length}</span>}
            </div>
            <Link to={createPageUrl("ApprovalsQueue")} className="text-xs font-medium flex items-center gap-0.5" style={{ color: MAGENTA }}>
              Approvals Queue <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {loading ? <div className="p-5 space-y-2">{[1,2,3].map(i=><div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse"/>)}</div>
          : pending.length === 0 ? (
            <div className="py-10 text-center text-gray-400 text-sm">
              <CheckCircle className="w-8 h-8 mx-auto mb-2 text-emerald-400" /> No proposals awaiting approval
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {pending.slice(0,5).map(p => {
                const createdDate = new Date(p.created_date);
                const ageDays = Math.round((new Date() - createdDate) / 86400000);
                const isUrgent = ageDays > 7;
                return (
                  <Link key={p.id} to={createPageUrl("Proposals")}
                    className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                    <div className={`p-2 rounded-lg flex-shrink-0 ${isUrgent ? "bg-red-50 border border-red-200" : "bg-teal-50 border border-teal-200"}`}>
                      <AlertTriangle className={`w-4 h-4 ${isUrgent ? "text-red-500" : "text-amber-500"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="font-semibold text-sm text-gray-800">{p.customer_name}</p>
                        {p.is_exception && <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">Exception</span>}
                        {isUrgent && <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-700">Overdue</span>}
                      </div>
                      <p className="text-xs text-gray-400">{p.product_name} · {p.type}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-bold text-sm" style={{ color: NAVY }}>CAD {p.proposed_price?.toLocaleString("en-CA")}</p>
                      <AgeBadge days={ageDays} />
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Pricing Coherence Alerts Section */}
      {(activeTab === "All" || activeTab === "Coherence Alerts") && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" style={{ color: "#d97706" }} />
              <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Pricing Coherence Alerts</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">{MOCK_COHERENCE_ALERTS.filter(a => a.severity === "High").length} High</span>
            </div>
            <Link to={createPageUrl("PricingCoherence")} className="text-xs font-medium flex items-center gap-0.5" style={{ color: MAGENTA }}>
              Coherence Checker <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {MOCK_COHERENCE_ALERTS.map(alert => (
              <Link key={alert.id} to={createPageUrl(alert.page)} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                <div className={`p-2 rounded-lg flex-shrink-0 ${alert.severity === "High" ? "bg-amber-50 border border-amber-200" : alert.severity === "Medium" ? "bg-teal-50 border border-teal-200" : "bg-gray-50 border border-gray-200"}`}>
                  <AlertTriangle className={`w-4 h-4 ${alert.severity === "High" ? "text-amber-500" : alert.severity === "Medium" ? "text-teal-500" : "text-gray-400"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-semibold text-sm text-gray-800">{alert.label}</p>
                    <PriorityBadge level={alert.severity} />
                  </div>
                  <p className="text-xs text-gray-400">{alert.detail}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-bold text-sm" style={{ color: MAGENTA }}>{alert.impact} at risk</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Rule Breaches */}
      {(activeTab === "All" || activeTab === "Rule Breaches") && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" style={{ color: "#dc2626" }} />
              <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Active Rule Breaches</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">{MOCK_RULE_BREACHES.filter(b=>b.severity==="High").length} High</span>
            </div>
            <Link to={createPageUrl("PricingCoherence")} className="text-xs font-medium flex items-center gap-0.5" style={{ color: MAGENTA }}>
              Coherence Checker <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-gray-50">
            {MOCK_RULE_BREACHES.map(b => (
              <div key={b.id} className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50">
                <div className={`p-2 rounded-lg flex-shrink-0 ${b.severity === "High" ? "bg-red-50 border border-red-200" : b.severity === "Medium" ? "bg-teal-50 border border-teal-200" : "bg-gray-50 border border-gray-200"}`}>
                  <AlertOctagon className={`w-4 h-4 ${b.severity === "High" ? "text-red-500" : b.severity === "Medium" ? "text-amber-500" : "text-gray-400"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="font-semibold text-sm text-gray-800">{b.rule}</p>
                    <PriorityBadge level={b.severity} />
                  </div>
                  <p className="text-xs text-gray-400">{b.customer} · {b.product}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-bold text-sm" style={{ color: MAGENTA }}>{b.impact} at risk</p>
                  <AgeBadge days={b.age} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expiring Section */}
      {(activeTab === "All" || activeTab === "Expiring") && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4" style={{ color: TEAL }} />
                <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Prices Expiring ≤30 Days</h2>
                {expiring.length > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-medium">{expiring.length}</span>}
              </div>
              <Link to={createPageUrl("PriceList")} className="text-xs font-medium" style={{ color: MAGENTA }}>Price List →</Link>
            </div>
            {expiring.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-xs"><CheckCircle className="w-6 h-6 mx-auto mb-2 text-emerald-400" />No prices expiring soon</div>
            ) : expiring.slice(0,5).map(p => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3 border-b border-gray-50 last:border-0">
                <div>
                  <p className="text-xs font-semibold text-gray-800">{p.customer_name}</p>
                  <p className="text-xs text-gray-400">{p.product_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-teal-600">{p.valid_to}</p>
                  <p className="text-xs text-gray-400">CAD {p.net_price}/t</p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4" style={{ color: MAGENTA }} />
                <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Promotions Ending Soon</h2>
                {expiringPromos.length > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 font-medium">{expiringPromos.length}</span>}
              </div>
              <Link to={createPageUrl("PromotionEffectiveness")} className="text-xs font-medium" style={{ color: MAGENTA }}>Promotions →</Link>
            </div>
            {expiringPromos.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-xs"><CheckCircle className="w-6 h-6 mx-auto mb-2 text-emerald-400" />No promotions ending soon</div>
            ) : expiringPromos.slice(0,5).map(p => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3 border-b border-gray-50 last:border-0">
                <div>
                  <p className="text-xs font-semibold text-gray-800">{p.name}</p>
                  <p className="text-xs text-gray-400">{p.product_family} · {p.customer_segment}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium" style={{ color: MAGENTA }}>{p.end_date}</p>
                  <p className="text-xs text-gray-400">{p.discount_pct}% disc</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}