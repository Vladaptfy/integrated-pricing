import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Users, TrendingUp, DollarSign, Percent } from "lucide-react";

import SegmentSummaryCards from "@/components/customer-analytics/SegmentSummaryCards";
import SegmentDetailPanel from "@/components/customer-analytics/SegmentDetailPanel";
import ProfitabilityMatrix from "@/components/customer-analytics/ProfitabilityMatrix";
import MarginLeakageChart from "@/components/customer-analytics/MarginLeakageChart";
import PriceSensitivityPanel from "@/components/customer-analytics/PriceSensitivityPanel";
import ShareOfWalletPanel from "@/components/customer-analytics/ShareOfWalletPanel";

const NAVY    = "#104a85";
const MAGENTA = "#c70d6d";
const EMERALD = "#059669";
const AMBER   = "#d97706";

const TABS = [
  { key: "profitability", label: "Profitability Distribution" },
  { key: "sensitivity",   label: "Price Sensitivity" },
  { key: "wallet",        label: "Share of Wallet" },
];

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

function KpiCard({ label, value, sub, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className="text-xl font-bold" style={{ color: color || NAVY }}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function SegmentationStrategy() {
  const [sales, setSales]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [activeSegment, setActiveSegment] = useState("A");
  const [activeTab, setActiveTab] = useState("profitability");

  useEffect(() => {
    base44.entities.RealizedSale.list("-sale_date", 1000)
      .then(setSales)
      .finally(() => setLoading(false));
  }, []);

  // Overall KPIs
  const kpis = useMemo(() => {
    if (!sales.length) return {};
    const customers = new Set(sales.map(r => r.customer_name).filter(Boolean));
    const avgMargin = mean(sales.map(r => r.realized_margin_pct).filter(v => v != null));
    const avgDiscount = mean(sales.map(r => r.discount_applied_pct).filter(v => v != null));
    const avgRealization = mean(sales.map(r => r.price_realization_pct).filter(v => v != null));
    const totalRev = sales.reduce((s, r) => s + (r.realized_net_price || 0) * (r.volume_tonnes || 0), 0);
    return { customers: customers.size, avgMargin, avgDiscount, avgRealization, totalRev };
  }, [sales]);

  // Per-segment stats for detail panel
  const segmentStats = useMemo(() => {
    const bySeg = {};
    sales.forEach(r => {
      const s = r.customer_segment || "C";
      if (!bySeg[s]) bySeg[s] = { customers: new Set(), margins: [], discounts: [], prices: [], volumes: [], realizations: [] };
      bySeg[s].customers.add(r.customer_name);
      if (r.realized_margin_pct != null) bySeg[s].margins.push(r.realized_margin_pct);
      if (r.discount_applied_pct != null) bySeg[s].discounts.push(r.discount_applied_pct);
      if (r.realized_net_price != null) bySeg[s].prices.push(r.realized_net_price);
      if (r.volume_tonnes != null) bySeg[s].volumes.push(r.volume_tonnes);
      if (r.price_realization_pct != null) bySeg[s].realizations.push(r.price_realization_pct);
    });
    const result = {};
    Object.entries(bySeg).forEach(([seg, d]) => {
      result[seg] = {
        customerCount: d.customers.size,
        avgMargin: mean(d.margins),
        avgDiscount: mean(d.discounts),
        avgPrice: mean(d.prices),
        avgRealization: mean(d.realizations),
        totalVolume: d.volumes.reduce((a, b) => a + b, 0),
      };
    });
    return result;
  }, [sales]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-72 bg-gray-100 rounded-lg animate-pulse" />
        <div className="grid grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
        <div className="h-64 bg-gray-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  const hasData = sales.length > 0;

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Analytics</span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Customer Analytics</h1>
          <p className="text-sm text-gray-400 mt-0.5">Customer profitability, price sensitivity, share-of-wallet &amp; differentiated pricing strategy</p>
        </div>
      </div>

      {/* Global KPIs */}
      {hasData ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label="Active Customers"    value={kpis.customers}                           sub="in sales data"    color={NAVY} />
          <KpiCard label="Avg Realized Margin" value={kpis.avgMargin != null ? `${kpis.avgMargin.toFixed(1)}%` : "—"} sub="across portfolio" color={kpis.avgMargin >= 28 ? EMERALD : AMBER} />
          <KpiCard label="Avg Discount Applied" value={kpis.avgDiscount != null ? `${kpis.avgDiscount.toFixed(1)}%` : "—"} sub="all segments"   color={NAVY} />
          <KpiCard label="Price Realization"   value={kpis.avgRealization != null ? `${kpis.avgRealization.toFixed(1)}%` : "—"} sub="vs list price" color={kpis.avgRealization >= 90 ? EMERALD : AMBER} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-400">
          <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="font-semibold text-gray-600 mb-1">No sales data yet</p>
          <p className="text-sm">Import realized sales records to activate customer analytics.</p>
        </div>
      )}

      {/* Segment Cards */}
      <SegmentSummaryCards
        sales={sales}
        activeSegment={activeSegment}
        onSelect={setActiveSegment}
      />

      {/* Segment detail */}
      <SegmentDetailPanel
        segment={activeSegment}
        stats={segmentStats[activeSegment]}
      />

      {/* Analysis Tabs */}
      {hasData && (
        <div className="space-y-4">
          {/* Tab bar */}
          <div className="flex items-center gap-1 bg-white rounded-xl border border-gray-100 shadow-sm p-1 w-fit">
            {TABS.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)}
                className="px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                style={activeTab === t.key ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "profitability" && (
            <div className="space-y-5">
              <MarginLeakageChart sales={sales} />
              <ProfitabilityMatrix sales={sales} />
            </div>
          )}
          {activeTab === "sensitivity" && <PriceSensitivityPanel sales={sales} />}
          {activeTab === "wallet"       && <ShareOfWalletPanel sales={sales} />}
        </div>
      )}
    </div>
  );
}