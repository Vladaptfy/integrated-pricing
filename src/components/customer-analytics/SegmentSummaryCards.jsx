import { useMemo } from "react";
import { TrendingUp, TrendingDown, Users, AlertTriangle } from "lucide-react";

const SEG_META = {
  A: { color: "#104a85", strategy: "Defend & Deepen",  maxDiscount: 6,  marginTarget: 33 },
  B: { color: "#0369a1", strategy: "Grow & Optimize",  maxDiscount: 8,  marginTarget: 28 },
  C: { color: "#0891b2", strategy: "Maintain & Recover",maxDiscount: 10, marginTarget: 26 },
  D: { color: "#c70d6d", strategy: "Recover Margin",    maxDiscount: 12, marginTarget: 24 },
};

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

export default function SegmentSummaryCards({ sales, activeSegment, onSelect }) {
  const segData = useMemo(() => {
    const bySeg = {};
    sales.forEach(r => {
      const s = r.customer_segment || "C";
      if (!bySeg[s]) bySeg[s] = { customers: new Set(), margins: [], discounts: [], revenues: [], prices: [] };
      bySeg[s].customers.add(r.customer_name);
      if (r.realized_margin_pct != null) bySeg[s].margins.push(r.realized_margin_pct);
      if (r.discount_applied_pct != null) bySeg[s].discounts.push(r.discount_applied_pct);
      if (r.realized_net_price != null && r.volume_tonnes != null) bySeg[s].revenues.push(r.realized_net_price * r.volume_tonnes);
      if (r.realized_net_price != null) bySeg[s].prices.push(r.realized_net_price);
    });
    return bySeg;
  }, [sales]);

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {["A", "B", "C", "D"].map(seg => {
        const meta = SEG_META[seg];
        const d = segData[seg] || { customers: new Set(), margins: [], discounts: [], revenues: [], prices: [] };
        const avgMargin = mean(d.margins);
        const avgDiscount = mean(d.discounts);
        const totalRev = d.revenues.reduce((a, b) => a + b, 0);
        const belowTarget = avgMargin != null && avgMargin < meta.marginTarget;
        const isActive = activeSegment === seg;
        return (
          <button key={seg} onClick={() => onSelect(seg)}
            className={`text-left bg-white rounded-xl border-2 p-4 shadow-sm transition-all hover:shadow-md`}
            style={{ borderColor: isActive ? meta.color : "#e5e7eb" }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold px-2 py-0.5 rounded-full text-white" style={{ background: meta.color }}>
                Seg {seg}
              </span>
              {belowTarget
                ? <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                : <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />}
            </div>
            <div className="flex items-end gap-1 mb-0.5">
              <p className="text-2xl font-bold text-gray-800">{d.customers.size}</p>
              <Users className="w-3.5 h-3.5 text-gray-300 mb-1" />
            </div>
            <p className="text-xs text-gray-400 mb-2">unique customers</p>
            <div className="space-y-0.5 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">Avg Margin</span>
                <span className="font-semibold" style={{ color: belowTarget ? "#d97706" : meta.color }}>
                  {avgMargin != null ? `${avgMargin.toFixed(1)}%` : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Avg Discount</span>
                <span className="font-medium text-gray-600">
                  {avgDiscount != null ? `${avgDiscount.toFixed(1)}%` : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Revenue</span>
                <span className="font-medium text-gray-600">
                  {totalRev > 0 ? `$${(totalRev / 1000).toFixed(0)}K` : "—"}
                </span>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-gray-50">
              <p className="text-xs font-semibold truncate" style={{ color: meta.color }}>{meta.strategy}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}