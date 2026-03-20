import { AlertTriangle, TrendingUp } from "lucide-react";

const NAVY   = "#104a85";
const MAGENTA= "#c70d6d";
const LIME   = "#becd34";
const AMBER  = "#d97706";

const CLASS_COLORS = { "Specialty": MAGENTA, "Premium Specialty": LIME };

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

export default function UnderPricedSpecialty({ products, realizedSales }) {
  const realized = {};
  realizedSales.forEach(r => {
    if (!realized[r.product_name]) realized[r.product_name] = [];
    if (r.realized_margin_pct != null) realized[r.product_name].push(r.realized_margin_pct);
  });

  const issues = products
    .filter(p => p.classification === "Specialty" || p.classification === "Premium Specialty")
    .map(p => {
      const avgR = mean(realized[p.name] || []);
      const gap = avgR != null && p.target_margin_pct != null ? p.target_margin_pct - avgR : null;
      return { ...p, realizedMargin: avgR, gap };
    })
    .filter(p => p.gap != null && p.gap > 0)
    .sort((a, b) => (b.gap || 0) - (a.gap || 0));

  if (issues.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Under-priced Specialty Products</h3>
        <p className="text-xs text-gray-400 mb-4">Specialty/Premium products below their target margin</p>
        <div className="py-8 text-center text-gray-400 text-sm">
          <TrendingUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
          All specialty products are achieving target margins.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Under-priced Specialty Products</h3>
        <span className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg bg-amber-50 text-amber-600">
          <AlertTriangle className="w-3 h-3" />{issues.length} product{issues.length !== 1 ? "s" : ""} flagged
        </span>
      </div>
      <p className="text-xs text-gray-400 mb-4">Specialty/Premium products realized below target margin — price recovery opportunity</p>
      <div className="space-y-2">
        {issues.map((p, i) => {
          const color = CLASS_COLORS[p.classification] || MAGENTA;
          const barWidth = Math.min(100, Math.max(5, (p.realizedMargin / p.target_margin_pct) * 100));
          return (
            <div key={i} className="rounded-xl border border-gray-100 p-3 bg-gray-50/50">
              <div className="flex items-start justify-between mb-2 gap-2">
                <div>
                  <span className="font-semibold text-xs text-gray-800">{p.name}</span>
                  <span className="ml-2 px-1.5 py-0.5 rounded-full text-xs font-semibold text-white" style={{ background: color }}>{p.classification}</span>
                </div>
                <span className="text-xs font-bold text-amber-600 whitespace-nowrap">
                  −{p.gap?.toFixed(1)}pp gap
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500 mb-2">
                <span>Realized: <span className="font-bold text-amber-600">{p.realizedMargin?.toFixed(1)}%</span></span>
                <span>Target: <span className="font-bold" style={{ color }}>{p.target_margin_pct}%</span></span>
                <span>Floor: <span className="font-bold text-gray-600">{p.min_margin_pct}%</span></span>
                <span>Max Disc: <span className="font-bold text-gray-600">{p.max_discount_pct}%</span></span>
              </div>
              {/* Progress bar */}
              <div className="w-full bg-gray-200 rounded-full h-1.5 relative">
                <div className="h-1.5 rounded-full transition-all" style={{ width: `${barWidth}%`, background: color }} />
                <div className="absolute top-0 h-1.5 w-0.5 bg-gray-500" style={{ left: "100%" }} title="Target" />
              </div>
              <div className="flex justify-between text-xs text-gray-400 mt-0.5">
                <span>Realized {p.realizedMargin?.toFixed(1)}%</span>
                <span>Target {p.target_margin_pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}