import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  AreaChart, Area, BarChart, Bar, ComposedChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import {
  TrendingUp, TrendingDown, CheckCircle, AlertTriangle,
  Clock, ChevronRight, Target, Zap, Info, Award
} from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const TEAL = "#0a7ea4";

const TREND_DATA = [
  { month: "Apr", margin: 30.2, target: 33, realized: 625, list: 680, discount: 8.1, compliance: 82 },
  { month: "May", margin: 31.0, target: 33, realized: 630, list: 680, discount: 7.4, compliance: 84 },
  { month: "Jun", margin: 31.8, target: 33, realized: 632, list: 682, discount: 7.3, compliance: 85 },
  { month: "Jul", margin: 30.5, target: 33, realized: 628, list: 682, discount: 7.9, compliance: 83 },
  { month: "Aug", margin: 31.2, target: 33, realized: 634, list: 684, discount: 7.3, compliance: 86 },
  { month: "Sep", margin: 32.1, target: 33, realized: 638, list: 685, discount: 6.9, compliance: 88 },
  { month: "Oct", margin: 31.5, target: 33, realized: 636, list: 685, discount: 7.1, compliance: 87 },
  { month: "Nov", margin: 32.8, target: 33, realized: 641, list: 686, discount: 6.6, compliance: 89 },
  { month: "Dec", margin: 33.1, target: 33, realized: 645, list: 688, discount: 6.3, compliance: 90 },
  { month: "Jan", margin: 34.2, target: 33, realized: 650, list: 690, discount: 5.8, compliance: 91 },
  { month: "Feb", margin: 33.7, target: 33, realized: 648, list: 690, discount: 6.1, compliance: 90 },
  { month: "Mar", margin: 35.1, target: 33, realized: 655, list: 692, discount: 5.4, compliance: 93 },
];

const REVENUE_BY_FAMILY = [
  { family: "Dairy Cattle",      revenue: 2340, margin: 33.2 },
  { family: "Beef Cattle",       revenue: 1820, margin: 31.8 },
  { family: "Swine",             revenue: 1450, margin: 29.4 },
  { family: "Poultry",           revenue: 980,  margin: 27.8 },
  { family: "Aquaculture",       revenue: 670,  margin: 38.5 },
  { family: "Minerals & Suppl.", revenue: 430,  margin: 41.2 },
];

const COMPLIANCE_BY_SEGMENT = [
  { segment: "Strategic",   compliant: 94, breach: 6 },
  { segment: "Key Account", compliant: 87, breach: 13 },
  { segment: "Standard",    compliant: 91, breach: 9 },
  { segment: "Small/Med",   compliant: 78, breach: 22 },
];

const TOP_OPPORTUNITIES = [
  { label: "Poultry Small/Med — Floor Recovery", value: "+CAD 78K", type: "Margin Recovery", urgent: true, page: "DiscountOpportunities" },
  { label: "Dairy Strategic — Mix Upgrade",       value: "+CAD 62K", type: "Mix Shift",        urgent: false, page: "DiscountOpportunities" },
  { label: "Swine Key Account — Discount Tighten",value: "+CAD 45K", type: "Discount Reduction",urgent: true, page: "DiscountEffectiveness" },
];

const RECENT_OVERRIDES = [
  { user: "M. Dubois",   action: "Discount override 14%",  customer: "Maritime Feeds Ltd",  severity: "High" },
  { user: "J. Morrison", action: "Floor breach approved",   customer: "Northern Feeds Co",   severity: "Medium" },
  { user: "A. Schmidt",  action: "Exception granted",       customer: "Sunrise Livestock",   severity: "Low" },
];

const AI_SUMMARY = "Margin improved +1.4pp MoM to 35.1% — strongest reading in 12 months, driven by Dairy Cattle (+2.1pp) and reduced discount leakage in the Strategic segment. Key concern: Small/Medium accounts show 22% discount non-compliance, representing ~CAD 112K annual leakage risk. Three proposals have been pending approval for >30 days and require escalation. Aquaculture remains the highest-margin family at 38.5% — consider accelerating mix shift into this category.";

const OPCOS    = ["All OpCos",     "Nutreco Canada", "Nutreco US", "Skretting"];
const SPECIES  = ["All Species",   "Cattle", "Swine", "Poultry", "Aquaculture"];
const SEGMENTS = ["All Segments",  "Strategic", "Key Account", "Standard", "Small/Medium"];
const PERIODS  = ["Last 12 Months","YTD 2026", "Q1 2026", "Q4 2025"];

function Kpi({ label, value, delta, deltaUp, sub, accent, warn }) {
  return (
    <div className={`bg-white rounded-xl border p-4 shadow-sm ${warn ? "border-teal-200 bg-teal-50/30" : "border-gray-100"}`}>
      <p className="text-xs text-gray-400 font-medium mb-1.5 leading-tight">{label}</p>
      <p className="text-xl font-bold leading-tight" style={{ color: accent || NAVY }}>{value}</p>
      {delta ? (
        <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${deltaUp ? "text-emerald-600" : "text-red-500"}`}>
          {deltaUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          {delta}
        </div>
      ) : sub ? <p className="text-xs text-gray-400 mt-1">{sub}</p> : null}
    </div>
  );
}

export default function Dashboard() {
  const [proposals, setProposals]     = useState([]);
  const [priceRecords, setPriceRecords] = useState([]);
  const [recentSales, setRecentSales]  = useState([]);
  const [loading, setLoading]          = useState(true);
  const [opco, setOpco]       = useState("All OpCos");
  const [species, setSpecies] = useState("All Species");
  const [segment, setSegment] = useState("All Segments");
  const [period, setPeriod]   = useState("Last 12 Months");

  useEffect(() => {
    Promise.all([
      base44.entities.Proposal.list("-created_date", 50),
      base44.entities.PriceRecord.list("-created_date", 100),
      base44.entities.RealizedSale.list("-sale_date", 20),
    ]).then(([p, pr, rs]) => {
      setProposals(p); setPriceRecords(pr); setRecentSales(rs);
    }).finally(() => setLoading(false));
  }, []);

  const pendingApprovals = proposals.filter(p => p.status === "Under Review");
  const activePrices     = priceRecords.filter(p => p.status === "Active");
  const expiringSoon     = priceRecords.filter(p => {
    if (!p.valid_to || p.status !== "Active") return false;
    return (new Date(p.valid_to) - new Date()) / 86400000 <= 30;
  });

  const avgMargin      = activePrices.length ? (activePrices.reduce((s,p) => s+(p.margin_pct||0),0)/activePrices.length).toFixed(1) : "35.1";
  const avgDiscount    = recentSales.length  ? (recentSales.reduce((s,r) => s+(r.discount_applied_pct||0),0)/recentSales.length).toFixed(1) : "7.3";
  const avgRealization = recentSales.length  ? (recentSales.reduce((s,r) => s+(r.price_realization_pct||0),0)/recentSales.length).toFixed(1) : "91.8";

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Integrated Pricing Platform</h1>
          <p className="text-xs text-gray-400 mt-0.5">Canada · {period} · M3 Integrated · Last refreshed: Today 08:42</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to={createPageUrl("ActionCenter")}
            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 bg-white">
            <Zap className="w-3.5 h-3.5" style={{ color: MAGENTA }} />
            Action Center
            {pendingApprovals.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-white text-xs" style={{ background: MAGENTA }}>{pendingApprovals.length}</span>
            )}
          </Link>
          <Link to={createPageUrl("Proposals")}
            className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-lg"
            style={{ background: MAGENTA }}>
            + New Proposal
          </Link>
        </div>
      </div>

      {/* Global Filter Bar */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-4 py-3 flex items-center gap-3 flex-wrap">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Filter:</span>
        {[
          { label: "OpCo",    value: opco,    set: setOpco,    opts: OPCOS },
          { label: "Species", value: species, set: setSpecies, opts: SPECIES },
          { label: "Segment", value: segment, set: setSegment, opts: SEGMENTS },
          { label: "Period",  value: period,  set: setPeriod,  opts: PERIODS },
        ].map(({ label, value, set, opts }) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="text-xs text-gray-400">{label}:</span>
            <select value={value} onChange={e => set(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none">
              {opts.map(o => <option key={o}>{o}</option>)}
            </select>
          </div>
        ))}
        <span className="ml-auto text-xs flex items-center gap-1.5" style={{ color: "#6b7a00" }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#becd34" }} /> Live · All figures CAD
        </span>
      </div>



      {/* KPI Row 1 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Kpi label="Revenue YTD"       value="CAD 7.84M"         delta="+8.2% vs prior yr"  deltaUp />
        <Kpi label="Gross Margin %"    value={`${avgMargin}%`}   delta="+1.4pp MoM"         deltaUp accent="#059669" />
        <Kpi label="Price Realization" value={`${avgRealization}%`} delta="+0.6pp MoM"      deltaUp />
        <Kpi label="Avg Discount %"    value={`${avgDiscount}%`} delta="-0.7pp MoM"         deltaUp />
        <Kpi label="Pocket Price /t"   value="CAD 638"           delta="+CAD 7 MoM"         deltaUp />
        <Kpi label="Pocket Margin"     value="29.1%"             delta="+0.9pp MoM"         deltaUp accent="#059669" />
      </div>

      {/* KPI Row 2 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Kpi label="Compliant Prices"    value="87%"                        sub="13% outside approved bands" />
        <Kpi label="Active Price Records" value={activePrices.length || "—"} sub="Customer-product pairs" />
        <Kpi label="Proposals Pending"   value={pendingApprovals.length}    sub="Awaiting review" accent={pendingApprovals.length > 3 ? MAGENTA : NAVY} warn={pendingApprovals.length > 3} />
        <Kpi label="Expiring ≤30d"        value={expiringSoon.length}        sub="Need renewal action" accent={expiringSoon.length > 3 ? TEAL : NAVY} warn={expiringSoon.length > 3} />
        <Kpi label="Implemented Actions" value="23"                         sub="This quarter" />
        <Kpi label="Ann. Value Created"  value="CAD 1.24M"                  delta="+CAD 180K QoQ" deltaUp accent="#059669" />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Realized Price vs List Price</h3>
              <p className="text-xs text-gray-400">CAD/tonne · shaded gap = discount leakage</p>
            </div>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: "#becd3425", color: "#6b7a00", border: "1px solid #becd34" }}>Gap narrowing ↑</span>
          </div>
          <ResponsiveContainer width="100%" height={195}>
            <AreaChart data={TREND_DATA} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="listGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={NAVY} stopOpacity={0.08} /><stop offset="95%" stopColor={NAVY} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="realGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.15} /><stop offset="95%" stopColor="#059669" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis domain={[605, 705]} tick={{ fontSize: 10 }} unit="$" width={40} />
              <Tooltip formatter={v => `CAD ${v}/t`} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Area type="monotone" dataKey="list"     name="List Price"     stroke={NAVY}    fill="url(#listGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="realized" name="Realized Price" stroke="#059669" fill="url(#realGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Revenue & Margin by Family</h3>
          <p className="text-xs text-gray-400 mb-4">CAD K YTD · margin % right</p>
          <div className="space-y-2.5">
            {REVENUE_BY_FAMILY.map(f => (
              <div key={f.family}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600 truncate max-w-28">{f.family}</span>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-gray-700 font-semibold">{f.revenue}K</span>
                    <span className="w-10 text-right font-semibold" style={{ color: f.margin >= 35 ? "#059669" : f.margin >= 30 ? TEAL : MAGENTA }}>{f.margin}%</span>
                  </div>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full">
                  <div className="h-1.5 rounded-full" style={{ width: `${(f.revenue / 2340) * 100}%`, background: f.margin >= 35 ? LIME : NAVY + "cc" }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Gross Margin Trend</h3>
          <p className="text-xs text-gray-400 mb-3">% vs target 33%</p>
          <ResponsiveContainer width="100%" height={155}>
            <ComposedChart data={TREND_DATA} margin={{ top: 0, right: 5, bottom: 0, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 9 }} />
              <YAxis domain={[28, 38]} tick={{ fontSize: 9 }} unit="%" />
              <Tooltip formatter={v => `${v}%`} />
              <Bar dataKey="margin" name="Margin %" fill={NAVY + "bb"} radius={[2,2,0,0]} />
              <Line type="monotone" dataKey="target" name="Target" stroke={MAGENTA} strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Discount Leakage Trend</h3>
          <p className="text-xs text-gray-400 mb-3">Avg discount % applied (↓ = better)</p>
          <ResponsiveContainer width="100%" height={155}>
            <AreaChart data={TREND_DATA} margin={{ top: 0, right: 5, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="discGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={MAGENTA} stopOpacity={0.2} /><stop offset="95%" stopColor={MAGENTA} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 9 }} />
              <YAxis domain={[4, 10]} tick={{ fontSize: 9 }} unit="%" />
              <Tooltip formatter={v => `${v}%`} />
              <Area type="monotone" dataKey="discount" name="Avg Discount" stroke={MAGENTA} fill="url(#discGrad)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Compliance by Segment</h3>
          <p className="text-xs text-gray-400 mb-4">% within approved discount bands</p>
          <div className="space-y-3">
            {COMPLIANCE_BY_SEGMENT.map(s => (
              <div key={s.segment}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600">{s.segment}</span>
                  <span className="font-semibold" style={{ color: s.compliant >= 90 ? "#059669" : s.compliant >= 85 ? TEAL : MAGENTA }}>{s.compliant}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${s.compliant}%`, background: s.compliant >= 90 ? LIME : s.compliant >= 85 ? TEAL : MAGENTA }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Pending Approvals */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Pending Approvals</h3>
            <Link to={createPageUrl("ApprovalsQueue")} className="text-xs flex items-center gap-0.5 font-medium" style={{ color: MAGENTA }}>
              Queue <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {loading ? <div className="space-y-2">{[1,2,3].map(i=><div key={i} className="h-10 bg-gray-100 rounded animate-pulse"/>)}</div>
          : pendingApprovals.length === 0 ? (
            <div className="text-center py-6 text-gray-400 text-xs">
              <CheckCircle className="w-7 h-7 mx-auto mb-2 text-emerald-400" /> All clear
            </div>
          ) : pendingApprovals.slice(0,4).map(p => (
            <Link key={p.id} to={createPageUrl("Proposals")}
              className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0 hover:bg-gray-50 px-1 rounded">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-gray-800 truncate">{p.customer_name}</p>
                <p className="text-xs text-gray-400 truncate">{p.product_name}</p>
              </div>
              <div className="text-right ml-2">
                <p className="text-xs font-bold" style={{ color: NAVY }}>CAD {p.proposed_price?.toLocaleString("en-CA")}</p>
                {p.is_exception && <span className="text-xs px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700">Exception</span>}
              </div>
            </Link>
          ))}
          {pendingApprovals.length > 4 && (
            <Link to={createPageUrl("ApprovalsQueue")} className="block text-center text-xs mt-2 py-1.5 rounded-lg bg-gray-50 text-gray-500 hover:bg-gray-100">
              +{pendingApprovals.length-4} more pending
            </Link>
          )}
        </div>

        {/* Top Opportunities */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Top Opportunities</h3>
            <Link to={createPageUrl("DiscountOpportunities")} className="text-xs flex items-center gap-0.5 font-medium" style={{ color: MAGENTA }}>
              All <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {TOP_OPPORTUNITIES.map((opp, i) => (
              <Link key={i} to={createPageUrl(opp.page)} className="flex items-start gap-3 p-2.5 rounded-lg bg-gray-50 border border-gray-100 hover:bg-blue-50/30 hover:border-blue-100">
                <div className="w-5 h-5 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5" style={{ background: NAVY }}>{i+1}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-gray-800 truncate">{opp.label}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700">{opp.type}</span>
                    {opp.urgent && <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-50 text-red-600">Urgent</span>}
                  </div>
                </div>
                <span className="text-xs font-bold flex-shrink-0" style={{ color: "#6b7a00" }}>{opp.value}</span>
              </Link>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-400">
            <span className="flex items-center gap-1" style={{ color: "#6b7a00" }}><Award className="w-3 h-3" /> Est. annual value: <strong>CAD 1.24M</strong></span>
          </div>
        </div>

        {/* Expiring + Overrides */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Expiring Prices ≤30d</h3>
            <Link to={createPageUrl("PriceList")} className="text-xs flex items-center gap-0.5 font-medium" style={{ color: MAGENTA }}>
              Price List <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {expiringSoon.length === 0 ? (
            <div className="text-center py-3 text-gray-400 text-xs mb-3">
              <CheckCircle className="w-5 h-5 mx-auto mb-1 text-emerald-400" /> No prices expiring soon
            </div>
          ) : expiringSoon.slice(0,3).map(p => (
            <div key={p.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
              <div className="min-w-0">
                <p className="text-xs font-medium text-gray-700 truncate">{p.customer_name}</p>
                <p className="text-xs text-gray-400">{p.valid_to}</p>
              </div>
              <span className="text-xs font-medium text-teal-600 flex-shrink-0 ml-2">{p.product_name?.slice(0,14)}…</span>
            </div>
          ))}
          <div className="mt-3 pt-3 border-t border-gray-50">
            <p className="text-xs font-semibold text-gray-500 mb-2">Recent Rule Overrides</p>
            {RECENT_OVERRIDES.map((r, i) => (
              <div key={i} className="flex items-center gap-2 py-1.5">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${r.severity === "High" ? "bg-red-500" : r.severity === "Medium" ? "bg-teal-400" : "bg-gray-300"}`} />
                <span className="text-xs text-gray-500 truncate flex-1">{r.action}</span>
                <span className="text-xs text-gray-400 flex-shrink-0">{r.user}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Sales */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
          <div>
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Recent Realized Sales</h3>
            <p className="text-xs text-gray-400">Latest transactions</p>
          </div>
          <Link to={createPageUrl("DiscountEffectiveness")} className="text-xs flex items-center gap-0.5 font-medium" style={{ color: MAGENTA }}>
            Full Analysis <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {["Date","Customer","Product","Family","Vol (t)","List","Realized","Real. %","Margin %"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentSales.slice(0,8).map(s => (
                <tr key={s.id} className="border-t border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-2.5 text-xs text-gray-400 whitespace-nowrap">{s.sale_date}</td>
                  <td className="px-4 py-2.5 font-medium text-gray-800">{s.customer_name}</td>
                  <td className="px-4 py-2.5 text-xs text-gray-500 max-w-32 truncate">{s.product_name}</td>
                  <td className="px-4 py-2.5 text-xs text-gray-400">{s.product_family}</td>
                  <td className="px-4 py-2.5 text-gray-600">{s.volume_tonnes}</td>
                  <td className="px-4 py-2.5 text-gray-500">CAD {s.list_price?.toLocaleString()}</td>
                  <td className="px-4 py-2.5 font-semibold" style={{ color: NAVY }}>CAD {s.realized_net_price?.toLocaleString()}</td>
                  <td className="px-4 py-2.5">
                    <span className={`text-xs font-medium ${(s.price_realization_pct||0)>=92?"text-emerald-600":(s.price_realization_pct||0)>=88?"text-teal-600":"text-red-500"}`}>
                      {s.price_realization_pct?.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`text-xs font-medium ${(s.realized_margin_pct||0)>=30?"text-emerald-600":(s.realized_margin_pct||0)>=25?"text-teal-600":"text-red-500"}`}>
                      {s.realized_margin_pct?.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
              {!loading && recentSales.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400 text-xs">No sales data yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}