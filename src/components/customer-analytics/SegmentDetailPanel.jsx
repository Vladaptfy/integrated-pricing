import { Shield, Target, AlertTriangle, CheckCircle2 } from "lucide-react";

const SEG_META = {
  A: {
    color: "#104a85",
    strategy: "Defend & Deepen",
    description: "Top-tier accounts with highest revenue and strategic long-term value. Minimize churn risk, maximize relationship depth, upsell premium products.",
    rules: ["Max discount 6%", "Floor price strictly enforced", "Finance Director approval for exceptions"],
    discountBand: "0–6%", marginTarget: "33–40%",
    actions: ["Quarterly joint business planning", "Premium product mix prioritization", "Annual contract review"],
    pricingImplication: "Price premium justified — do not erode with reactive discounting.",
    sensitivity: "Low",
  },
  B: {
    color: "#0369a1",
    strategy: "Grow & Optimize",
    description: "High-value accounts with strong growth potential. Balance competitive positioning with margin improvement. Use targeted promotions to accelerate volume.",
    rules: ["Max discount 8%", "Target margin >28%", "Pricing Manager approval >6%"],
    discountBand: "4–8%", marginTarget: "28–35%",
    actions: ["Bi-annual price review", "Volume incentive programme", "Opportunity scoring quarterly"],
    pricingImplication: "Invest selectively in promotions — ROI-threshold required for exceptions.",
    sensitivity: "Moderate",
  },
  C: {
    color: "#0891b2",
    strategy: "Maintain & Recover",
    description: "Mid-tier stable accounts not growing. Tighten discount exceptions, improve realization rate. Floor price compliance is the key metric.",
    rules: ["Max discount 10%", "No exceptions without documentation", "Monthly compliance review"],
    discountBand: "5–10%", marginTarget: "26–32%",
    actions: ["Annual price review", "Compliance monitoring", "Exception reduction programme"],
    pricingImplication: "Enforce floor prices rigorously. Exception creep is the main risk.",
    sensitivity: "Moderate–High",
  },
  D: {
    color: "#c70d6d",
    strategy: "Recover Margin",
    description: "Smallest accounts with highest discount rates and lowest margins. Priority: floor price recovery, limit exceptions, increase realization. Consider minimum order policies.",
    rules: ["Max discount 12%", "Hard floor enforcement", "Regional Manager sign-off for exceptions"],
    discountBand: "8–12%", marginTarget: "24–30%",
    actions: ["Price increase programme", "Exception audit", "Volume incentive restructure"],
    pricingImplication: "High discount dependency. Gradual repricing programme needed.",
    sensitivity: "High",
  },
};

const SENSITIVITY_COLORS = {
  "Low": "#059669",
  "Moderate": "#d97706",
  "Moderate–High": "#ea580c",
  "High": "#c70d6d",
};

export default function SegmentDetailPanel({ segment, stats }) {
  const meta = SEG_META[segment];
  if (!meta) return null;

  const belowTarget = stats?.avgMargin != null && stats.avgMargin < parseFloat(meta.marginTarget);
  const discountExceeded = stats?.avgDiscount != null && stats.avgDiscount > parseInt(meta.discountBand.split("–")[1]);

  return (
    <div className="bg-white rounded-xl border-2 shadow-sm overflow-hidden" style={{ borderColor: meta.color }}>
      <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between" style={{ background: meta.color + "08" }}>
        <div>
          <h2 className="font-bold text-base" style={{ color: meta.color }}>Segment {segment} — Pricing Strategy & Policy</h2>
          <p className="text-xs text-gray-500 mt-0.5">{meta.strategy}</p>
        </div>
        <div className="flex items-center gap-2">
          {belowTarget && (
            <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg">
              <AlertTriangle className="w-3 h-3" /> Below margin target
            </span>
          )}
          {discountExceeded && (
            <span className="flex items-center gap-1 text-xs font-semibold text-red-600 bg-red-50 px-2 py-1 rounded-lg">
              <AlertTriangle className="w-3 h-3" /> Discount band exceeded
            </span>
          )}
          {!belowTarget && !discountExceeded && (
            <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
              <CheckCircle2 className="w-3 h-3" /> On track
            </span>
          )}
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Description + bands */}
        <div className="lg:col-span-2 space-y-4">
          <p className="text-sm text-gray-600 leading-relaxed">{meta.description}</p>

          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs font-semibold text-gray-400 mb-1 uppercase tracking-wide">Discount Band</p>
              <p className="text-base font-bold" style={{ color: meta.color }}>{meta.discountBand}</p>
              {stats?.avgDiscount != null && (
                <p className={`text-xs mt-0.5 font-medium ${discountExceeded ? "text-red-500" : "text-emerald-600"}`}>
                  Actual: {stats.avgDiscount.toFixed(1)}%
                </p>
              )}
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs font-semibold text-gray-400 mb-1 uppercase tracking-wide">Margin Target</p>
              <p className="text-base font-bold" style={{ color: meta.color }}>{meta.marginTarget}</p>
              {stats?.avgMargin != null && (
                <p className={`text-xs mt-0.5 font-medium ${belowTarget ? "text-amber-500" : "text-emerald-600"}`}>
                  Actual: {stats.avgMargin.toFixed(1)}%
                </p>
              )}
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs font-semibold text-gray-400 mb-1 uppercase tracking-wide">Price Sensitivity</p>
              <p className="text-base font-bold" style={{ color: SENSITIVITY_COLORS[meta.sensitivity] }}>{meta.sensitivity}</p>
              <p className="text-xs text-gray-400 mt-0.5">Elasticity profile</p>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-xs font-semibold text-gray-600 mb-1">💡 Pricing Implication</p>
            <p className="text-xs text-gray-500 leading-relaxed">{meta.pricingImplication}</p>
          </div>

          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">Active Business Rules</p>
            <div className="space-y-1.5">
              {meta.rules.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-1.5">
                  <Shield className="w-3 h-3 flex-shrink-0" style={{ color: meta.color }} /> {r}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">Recommended Actions</p>
            <div className="space-y-1.5">
              {meta.actions.map((a, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg px-3 py-1.5">
                  <Target className="w-3 h-3 flex-shrink-0 mt-0.5" style={{ color: meta.color }} /> {a}
                </div>
              ))}
            </div>
          </div>

          {stats && (
            <div>
              <p className="text-xs font-semibold text-gray-600 mb-2">Live Performance Snapshot</p>
              <div className="space-y-1.5 text-xs">
                {[
                  ["Customers", stats.customerCount],
                  ["Avg Net Price", stats.avgPrice != null ? `$${stats.avgPrice.toFixed(0)}/t` : "—"],
                  ["Avg Margin", stats.avgMargin != null ? `${stats.avgMargin.toFixed(1)}%` : "—"],
                  ["Avg Discount", stats.avgDiscount != null ? `${stats.avgDiscount.toFixed(1)}%` : "—"],
                  ["Price Realization", stats.avgRealization != null ? `${stats.avgRealization.toFixed(1)}%` : "—"],
                  ["Total Volume", stats.totalVolume != null ? `${stats.totalVolume.toLocaleString()} t` : "—"],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between bg-gray-50 rounded-lg px-3 py-1.5">
                    <span className="text-gray-400">{label}</span>
                    <span className="font-semibold text-gray-700">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}