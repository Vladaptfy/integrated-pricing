import { Package, TrendingUp, AlertTriangle, ShieldCheck } from "lucide-react";

const NAVY    = "#104a85";
const MAGENTA = "#c70d6d";
const EMERALD = "#059669";
const AMBER   = "#d97706";

const CLASS_COLORS = {
  "Commodity":        { bg: "#f0f4fa", text: "#104a85", dot: "#104a85" },
  "Specialty":        { bg: "#fdf0f6", text: "#c70d6d", dot: "#c70d6d" },
  "Premium Specialty":{ bg: "#f8fae8", text: "#7a8520", dot: "#becd34" },
};

function KpiCard({ label, value, sub, color, icon: Icon }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-gray-400">{label}</p>
        {Icon && <Icon className="w-4 h-4 text-gray-200" />}
      </div>
      <p className="text-xl font-bold" style={{ color: color || NAVY }}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

export default function ClassificationKpis({ products, realizedSales }) {
  const byClass = { Commodity: [], Specialty: [], "Premium Specialty": [] };
  products.forEach(p => {
    const c = p.classification || "Commodity";
    if (byClass[c]) byClass[c].push(p);
  });

  // Build realized margin per product from sales
  const realized = {};
  realizedSales.forEach(r => {
    const k = r.product_name;
    if (!realized[k]) realized[k] = [];
    if (r.realized_margin_pct != null) realized[k].push(r.realized_margin_pct);
  });
  const avgRealized = (name) => {
    const vals = realized[name] || [];
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  // Under-priced specialty: realized margin < min_margin_pct
  const underPriced = products.filter(p => {
    if (p.classification === "Commodity") return false;
    const r = avgRealized(p.name);
    return r != null && p.min_margin_pct != null && r < p.min_margin_pct;
  });

  // Avg target margin by class
  const avgTarget = (cls) => {
    const items = byClass[cls].filter(p => p.target_margin_pct != null);
    return items.length ? items.reduce((s, p) => s + p.target_margin_pct, 0) / items.length : null;
  };

  const marginSpread = avgTarget("Premium Specialty") != null && avgTarget("Commodity") != null
    ? (avgTarget("Premium Specialty") - avgTarget("Commodity")).toFixed(1)
    : "—";

  return (
    <div className="space-y-4">
      {/* Classification pill summary */}
      <div className="flex gap-2 flex-wrap">
        {Object.entries(CLASS_COLORS).map(([cls, style]) => (
          <div key={cls} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border"
            style={{ background: style.bg, color: style.text, borderColor: style.dot + "40" }}>
            <span className="w-2 h-2 rounded-full" style={{ background: style.dot }} />
            {cls} <span className="font-bold ml-1">{byClass[cls]?.length || 0}</span>
          </div>
        ))}
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Total Products"          value={products.length}             sub="in portfolio"       color={NAVY}    icon={Package} />
        <KpiCard label="Specialty+ Target Margin" value={avgTarget("Specialty") != null ? `${avgTarget("Specialty").toFixed(1)}%` : "—"} sub="avg target vs commodity" color="#3b82f6" icon={TrendingUp} />
        <KpiCard label="Premium Specialty Margin" value={avgTarget("Premium Specialty") != null ? `${avgTarget("Premium Specialty").toFixed(1)}%` : "—"} sub={`+${marginSpread}pp vs commodity`} color="#9333ea" icon={ShieldCheck} />
        <KpiCard label="Under-priced Specialty"   value={underPriced.length}         sub="below min margin"   color={underPriced.length > 0 ? MAGENTA : EMERALD} icon={AlertTriangle} />
      </div>
    </div>
  );
}