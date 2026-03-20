import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell, Legend,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from "recharts";

const NAVY    = "#104a85";
const MAGENTA = "#c70d6d";
const LIME    = "#becd34";
const EMERALD = "#059669";
const AMBER   = "#d97706";

const CLASS_COLORS = { "Commodity": NAVY, "Specialty": MAGENTA, "Premium Specialty": LIME };

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-36">
      <p className="font-bold text-gray-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-gray-500">{p.name}</span>
          </span>
          <span className="font-bold text-gray-800">{typeof p.value === "number" ? `${p.value.toFixed(1)}%` : p.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function MarginByClassChart({ products, realizedSales }) {
  const { byProduct, byClass, radarData } = useMemo(() => {
    // realized avg margin per product
    const realized = {};
    realizedSales.forEach(r => {
      if (!realized[r.product_name]) realized[r.product_name] = [];
      if (r.realized_margin_pct != null) realized[r.product_name].push(r.realized_margin_pct);
    });

    const byProduct = products.map(p => ({
      name: p.name.length > 22 ? p.name.slice(0, 22) + "…" : p.name,
      fullName: p.name,
      classification: p.classification || "Commodity",
      target: p.target_margin_pct,
      floor: p.min_margin_pct,
      realized: mean(realized[p.name] || []),
    })).sort((a, b) => (b.target || 0) - (a.target || 0));

    const byClassMap = {};
    byProduct.forEach(p => {
      const c = p.classification;
      if (!byClassMap[c]) byClassMap[c] = { targets: [], realizeds: [], floors: [], maxDiscounts: [] };
      if (p.target != null) byClassMap[c].targets.push(p.target);
      if (p.realized != null) byClassMap[c].realizeds.push(p.realized);
      if (p.floor != null) byClassMap[c].floors.push(p.floor);
    });
    products.forEach(p => {
      const c = p.classification || "Commodity";
      if (byClassMap[c] && p.max_discount_pct != null) byClassMap[c].maxDiscounts.push(p.max_discount_pct);
    });

    const byClass = Object.entries(byClassMap).map(([cls, d]) => ({
      name: cls,
      "Target Margin": mean(d.targets),
      "Realized Margin": mean(d.realizeds),
      "Min Margin (Floor)": mean(d.floors),
    }));

    const radarData = [
      { metric: "Target Margin", Commodity: mean(byClassMap["Commodity"]?.targets || []), Specialty: mean(byClassMap["Specialty"]?.targets || []), "Premium Specialty": mean(byClassMap["Premium Specialty"]?.targets || []) },
      { metric: "Min Margin",    Commodity: mean(byClassMap["Commodity"]?.floors || []),  Specialty: mean(byClassMap["Specialty"]?.floors || []),  "Premium Specialty": mean(byClassMap["Premium Specialty"]?.floors || []) },
      { metric: "Max Discount",  Commodity: mean(byClassMap["Commodity"]?.maxDiscounts || []), Specialty: mean(byClassMap["Specialty"]?.maxDiscounts || []), "Premium Specialty": mean(byClassMap["Premium Specialty"]?.maxDiscounts || []) },
      { metric: "Realized",      Commodity: mean(byClassMap["Commodity"]?.realizeds || []),    Specialty: mean(byClassMap["Specialty"]?.realizeds || []),    "Premium Specialty": mean(byClassMap["Premium Specialty"]?.realizeds || []) },
    ];

    return { byProduct, byClass, radarData };
  }, [products, realizedSales]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Margin by classification */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Target vs Realized Margin by Classification</h3>
        <p className="text-xs text-gray-400 mb-4">Average margin % — target, floor guardrail & realized</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={byClass} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 9 }} />
            <YAxis tick={{ fontSize: 10 }} unit="%" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="Target Margin"    fill={NAVY}    radius={[3,3,0,0]} />
            <Bar dataKey="Realized Margin"  fill={EMERALD} radius={[3,3,0,0]} />
            <Bar dataKey="Min Margin (Floor)" fill={AMBER} radius={[3,3,0,0]} opacity={0.7} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Radar comparison */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Pricing Profile Comparison</h3>
        <p className="text-xs text-gray-400 mb-4">Avg % by metric — classification overlay</p>
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={radarData} margin={{ top: 5, right: 20, bottom: 5, left: 20 }}>
            <PolarGrid stroke="#f0f0f0" />
            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 9, fill: "#9ca3af" }} />
            <PolarRadiusAxis tick={{ fontSize: 8 }} angle={30} domain={[0, 50]} />
            <Radar name="Commodity"         dataKey="Commodity"         stroke={NAVY}    fill={NAVY}    fillOpacity={0.15} strokeWidth={2} />
            <Radar name="Specialty"         dataKey="Specialty"         stroke={MAGENTA} fill={MAGENTA} fillOpacity={0.15} strokeWidth={2} />
            <Radar name="Premium Specialty" dataKey="Premium Specialty" stroke={LIME}    fill={LIME}    fillOpacity={0.15} strokeWidth={2} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Tooltip content={<CustomTooltip />} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Per-product margin bar */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 lg:col-span-2">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Target Margin by Product — Colour-coded by Classification</h3>
        <p className="text-xs text-gray-400 mb-4">Sorted by target margin descending · floor line shown</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={byProduct} margin={{ top: 5, right: 10, bottom: 40, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-25} textAnchor="end" height={60} interval={0} />
            <YAxis tick={{ fontSize: 10 }} unit="%" />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0]?.payload;
                return (
                  <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1">
                    <p className="font-bold text-gray-800">{d.fullName}</p>
                    <p className="text-gray-500">Classification: <span className="font-semibold" style={{ color: CLASS_COLORS[d.classification] }}>{d.classification}</span></p>
                    <p className="text-gray-500">Target: <span className="font-bold">{d.target?.toFixed(1)}%</span></p>
                    <p className="text-gray-500">Floor: <span className="font-bold">{d.floor?.toFixed(1)}%</span></p>
                    {d.realized != null && <p className="text-gray-500">Realized: <span className="font-bold">{d.realized?.toFixed(1)}%</span></p>}
                  </div>
                );
              }}
            />
            <Bar dataKey="target" name="Target Margin %" radius={[3,3,0,0]}>
              {byProduct.map((d, i) => (
                <Cell key={i} fill={CLASS_COLORS[d.classification] || "#6b7280"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-2 text-xs">
          {Object.entries(CLASS_COLORS).map(([cls, col]) => (
            <span key={cls} className="flex items-center gap-1 text-gray-500">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: col }} />{cls}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}