import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  ScatterChart, Scatter, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine, Legend
} from "recharts";
import { Users, Package, TrendingDown, TrendingUp, BarChart2 } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";

// Simple linear regression: returns { slope, intercept, r2 }
function linearRegression(points) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const ssxy = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  const ssxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const ssyy = points.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const slope = ssxx === 0 ? 0 : ssxy / ssxx;
  const intercept = my - slope * mx;
  const r2 = (ssxx === 0 || ssyy === 0) ? 0 : (ssxy ** 2) / (ssxx * ssyy);
  return { slope, intercept, r2 };
}

function regressionLine(reg, points) {
  if (!points.length) return [];
  const xs = points.map(p => p.x);
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  return [
    { x: min, y: reg.intercept + reg.slope * min },
    { x: max, y: reg.intercept + reg.slope * max },
  ];
}

const BANDS = [
  { label: "0–5%",   min: 0,  max: 5  },
  { label: "5–10%",  min: 5,  max: 10 },
  { label: "10–15%", min: 10, max: 15 },
  { label: "15–20%", min: 15, max: 20 },
  { label: "20–25%", min: 20, max: 25 },
  { label: "25%+",   min: 25, max: 100 },
];

const FAMILIES = ["All Families", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS = ["All Segments", "A", "B", "C", "D"];

function KpiCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded-lg" style={{ background: color + "18" }}>
          <Icon className="w-4 h-4" style={{ color }} />
        </div>
        <p className="text-xs text-gray-400 font-medium">{label}</p>
      </div>
      <p className="text-xl font-bold" style={{ color: NAVY }}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}

export default function DiscountEffectiveness() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [granularity, setGranularity] = useState("product"); // "product" | "customer"
  const [familyFilter, setFamilyFilter] = useState("All Families");
  const [segmentFilter, setSegmentFilter] = useState("All Segments");
  const [correlationY, setCorrelationY] = useState("volume"); // "volume" | "margin"

  useEffect(() => {
    base44.entities.RealizedSale.list("-sale_date", 1000).then(setSales).finally(() => setLoading(false));
  }, []);

  const scoped = useMemo(() => sales.filter(s => {
    const mF = familyFilter === "All Families" || s.product_family === familyFilter;
    const mS = segmentFilter === "All Segments" || s.customer_segment === segmentFilter;
    return mF && mS && s.discount_applied_pct != null && s.discount_applied_pct > 0;
  }), [sales, familyFilter, segmentFilter]);

  // KPIs
  const kpis = useMemo(() => {
    if (!scoped.length) return {};
    const avgDiscount = scoped.reduce((s, r) => s + r.discount_applied_pct, 0) / scoped.length;
    const avgMargin = scoped.reduce((s, r) => s + (r.realized_margin_pct || 0), 0) / scoped.length;
    const totalVolume = scoped.reduce((s, r) => s + (r.volume_tonnes || 0), 0);
    const totalMarginCAD = scoped.reduce((s, r) => s + (r.realized_margin_cad || 0), 0);
    const avgRealization = scoped.reduce((s, r) => s + (r.price_realization_pct || 0), 0) / scoped.length;
    return { avgDiscount, avgMargin, totalVolume, totalMarginCAD, avgRealization, count: scoped.length };
  }, [scoped]);

  // Scatter data: discount vs chosen Y
  const scatterData = useMemo(() => scoped.map(r => ({
    x: parseFloat(r.discount_applied_pct?.toFixed(1)),
    y: correlationY === "volume"
      ? r.volume_tonnes || 0
      : r.realized_margin_pct || 0,
    name: granularity === "product" ? r.product_name : r.customer_name,
  })), [scoped, correlationY, granularity]);

  const regression = useMemo(() => linearRegression(scatterData), [scatterData]);
  const regLine = useMemo(() => regressionLine(regression, scatterData), [regression, scatterData]);

  // Band analysis
  const bandData = useMemo(() => BANDS.map(b => {
    const rows = scoped.filter(r => r.discount_applied_pct >= b.min && r.discount_applied_pct < b.max);
    const avgMarg = rows.length ? rows.reduce((s, r) => s + (r.realized_margin_pct || 0), 0) / rows.length : 0;
    const avgVol = rows.length ? rows.reduce((s, r) => s + (r.volume_tonnes || 0), 0) / rows.length : 0;
    const totalMarg = rows.reduce((s, r) => s + (r.realized_margin_cad || 0), 0);
    return { band: b.label, avgMarg: parseFloat(avgMarg.toFixed(1)), avgVol: parseFloat(avgVol.toFixed(1)), totalMarg: Math.round(totalMarg / 1000), count: rows.length };
  }), [scoped]);

  // Granularity table
  const tableData = useMemo(() => {
    const key = granularity === "product" ? "product_name" : "customer_name";
    const map = {};
    scoped.forEach(r => {
      const k = r[key] || "Unknown";
      if (!map[k]) map[k] = { name: k, sub: granularity === "product" ? r.product_family : r.customer_segment, discounts: [], volumes: [], margins: [], marginCAD: 0, count: 0 };
      map[k].discounts.push(r.discount_applied_pct || 0);
      map[k].volumes.push(r.volume_tonnes || 0);
      map[k].margins.push(r.realized_margin_pct || 0);
      map[k].marginCAD += r.realized_margin_cad || 0;
      map[k].count += 1;
    });
    return Object.values(map).map(d => ({
      name: d.name,
      sub: d.sub,
      count: d.count,
      avgDiscount: d.discounts.reduce((s, v) => s + v, 0) / d.count,
      totalVolume: d.volumes.reduce((s, v) => s + v, 0),
      avgMarginPct: d.margins.reduce((s, v) => s + v, 0) / d.count,
      totalMarginCAD: d.marginCAD,
      realization: d.discounts.reduce((s, v) => s + v, 0) / d.count,
    })).sort((a, b) => b.totalVolume - a.totalVolume);
  }, [scoped, granularity]);

  const yLabel = correlationY === "volume" ? "Volume (tonnes)" : "Margin %";
  const r2pct = (regression.r2 * 100).toFixed(0);
  const rSign = regression.slope >= 0 ? "positive" : "negative";

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: MAGENTA }}>
              Discounts & Promotions
            </span>
          </div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Discount Effectiveness</h1>
          <p className="text-sm text-gray-400 mt-0.5">Historical analysis of applied discounts · volume, margin & realization impact</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={familyFilter} onChange={e => setFamilyFilter(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-600 focus:outline-none">
            {FAMILIES.map(f => <option key={f}>{f}</option>)}
          </select>
          <select value={segmentFilter} onChange={e => setSegmentFilter(e.target.value)}
            className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white text-gray-600 focus:outline-none">
            {SEGMENTS.map(s => <option key={s}>{s}</option>)}
          </select>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden text-sm bg-white">
            <button onClick={() => setGranularity("product")}
              className="flex items-center gap-1.5 px-3 py-2 font-medium transition-colors"
              style={granularity === "product" ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
              <Package className="w-3.5 h-3.5" /> Product
            </button>
            <button onClick={() => setGranularity("customer")}
              className="flex items-center gap-1.5 px-3 py-2 font-medium transition-colors"
              style={granularity === "customer" ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
              <Users className="w-3.5 h-3.5" /> Customer
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KpiCard icon={BarChart2} label="Avg. Discount Applied" value={`${kpis.avgDiscount?.toFixed(1) || "—"}%`} sub={`${kpis.count || 0} discount transactions`} color={NAVY} />
        <KpiCard icon={TrendingDown} label="Avg. Realized Margin" value={`${kpis.avgMargin?.toFixed(1) || "—"}%`} sub="On discounted sales" color={MAGENTA} />
        <KpiCard icon={TrendingUp} label="Total Discounted Volume" value={`${((kpis.totalVolume || 0) / 1000).toFixed(1)}Kt`} sub="Combined tonnes" color={NAVY} />
        <KpiCard icon={TrendingUp} label="Total Margin CAD" value={`CAD ${((kpis.totalMarginCAD || 0) / 1000).toFixed(0)}K`} sub="Net margin generated" color={LIME.replace("becd34", "7c9c00") ? "#7c9c00" : LIME} />
        <KpiCard icon={BarChart2} label="Price Realization" value={`${kpis.avgRealization?.toFixed(1) || "—"}%`} sub="Realized vs list price" color="#7c3aed" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Correlation / Regression scatter */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Discount Depth vs {yLabel}</h3>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs bg-white">
              <button onClick={() => setCorrelationY("volume")}
                className="px-2.5 py-1.5 font-medium transition-colors"
                style={correlationY === "volume" ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
                Volume
              </button>
              <button onClick={() => setCorrelationY("margin")}
                className="px-2.5 py-1.5 font-medium transition-colors"
                style={correlationY === "margin" ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
                Margin %
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400 mb-1">
            Regression R² = <strong>{r2pct}%</strong> · <strong>{rSign}</strong> correlation ·
            slope {regression.slope >= 0 ? "+" : ""}{regression.slope.toFixed(2)} per 1% discount
          </p>
          <div className={`text-xs rounded-lg px-3 py-1.5 mb-3 inline-block font-medium ${
            regression.r2 < 0.15 ? "bg-gray-100 text-gray-500"
            : correlationY === "volume" && regression.slope > 0 ? "bg-emerald-50 text-emerald-700"
            : correlationY === "margin" && regression.slope < 0 ? "bg-red-50 text-red-600"
            : "bg-amber-50 text-amber-700"
          }`}>
            {regression.r2 < 0.15
              ? "Weak correlation — discounts show limited impact on " + yLabel.toLowerCase()
              : correlationY === "volume" && regression.slope > 0
              ? "Discounts positively drive volume uplift"
              : correlationY === "margin" && regression.slope < 0
              ? "Deeper discounts erode margin — pricing risk"
              : "Moderate correlation detected"}
          </div>
          {loading ? <div className="h-52 bg-gray-50 rounded-lg animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <ScatterChart margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="x" name="Discount %" unit="%" tick={{ fontSize: 10 }} label={{ value: "Discount %", position: "insideBottom", offset: -2, fontSize: 10 }} />
                <YAxis dataKey="y" name={yLabel} tick={{ fontSize: 10 }} />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} content={({ payload }) => {
                  if (!payload?.length) return null;
                  const d = payload[0]?.payload;
                  return (
                    <div className="bg-white border border-gray-200 rounded-lg p-2 text-xs shadow-lg">
                      <p className="font-semibold text-gray-700 truncate max-w-40">{d?.name}</p>
                      <p className="text-gray-500">Discount: {d?.x}%</p>
                      <p className="text-gray-500">{yLabel}: {d?.y?.toFixed(1)}</p>
                    </div>
                  );
                }} />
                <Scatter data={scatterData} fill={MAGENTA} opacity={0.55} />
                <Scatter data={regLine} fill="none" line={{ stroke: NAVY, strokeWidth: 2, strokeDasharray: "5 5" }} shape={() => null} legendType="none" />
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Margin by discount band */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Margin % by Discount Band</h3>
          <p className="text-xs text-gray-400 mb-4">Average realized margin across discount depth bands</p>
          {loading ? <div className="h-52 bg-gray-50 rounded-lg animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={bandData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="band" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit="%" domain={[0, "auto"]} />
                <Tooltip formatter={(v, n) => n === "avgMarg" ? `${v}%` : `${v} t avg`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <ReferenceLine y={30} stroke={MAGENTA} strokeDasharray="4 4" label={{ value: "Target 30%", position: "right", fontSize: 9, fill: MAGENTA }} />
                <Bar dataKey="avgMarg" name="Avg Margin %" fill={NAVY} radius={[3, 3, 0, 0]} />
                <Bar dataKey="avgVol" name="Avg Volume (t)" fill={LIME} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Volume & Margin tradeoff by band */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Volume–Margin Tradeoff by Discount Band</h3>
        <p className="text-xs text-gray-400 mb-4">Are deeper discounts actually generating enough volume to offset margin loss?</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {["Discount Band", "Transactions", "Avg Volume / txn (t)", "Avg Margin %", "Total Margin (CAD K)", "Verdict"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bandData.filter(b => b.count > 0).map(b => {
                const verdict = b.avgMarg >= 30
                  ? { label: "Healthy", cls: "bg-emerald-100 text-emerald-700" }
                  : b.avgMarg >= 24
                  ? { label: "Marginal", cls: "bg-amber-100 text-amber-700" }
                  : { label: "Loss Risk", cls: "bg-red-100 text-red-600" };
                return (
                  <tr key={b.band} className="border-t border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium text-gray-800">{b.band}</td>
                    <td className="px-4 py-2.5 text-gray-500">{b.count}</td>
                    <td className="px-4 py-2.5 text-gray-600">{b.avgVol.toFixed(1)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`font-semibold ${b.avgMarg >= 30 ? "text-emerald-600" : b.avgMarg >= 24 ? "text-amber-600" : "text-red-500"}`}>
                        {b.avgMarg.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium" style={{ color: NAVY }}>CAD {b.totalMarg}K</td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${verdict.cls}`}>{verdict.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Granularity breakdown table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-sm" style={{ color: NAVY }}>
              Discount Performance by {granularity === "product" ? "Product" : "Customer"}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">Ranked by total discounted volume</p>
          </div>
          <span className="text-xs text-gray-400">{tableData.length} {granularity === "product" ? "products" : "customers"}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {[granularity === "product" ? "Product" : "Customer", "Transactions", "Avg Discount %", "Total Volume (t)", "Avg Margin %", "Total Margin CAD"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-4 py-2.5"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
                ))
              ) : tableData.slice(0, 15).map(row => (
                <tr key={row.name} className="border-t border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-gray-800">{row.name}</p>
                    <p className="text-xs text-gray-400">{row.sub}</p>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500">{row.count}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-100 rounded-full h-1.5 max-w-16">
                        <div className="h-1.5 rounded-full" style={{ width: `${Math.min(row.avgDiscount * 4, 100)}%`, background: MAGENTA }} />
                      </div>
                      <span className="text-gray-600 tabular-nums">{row.avgDiscount.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-medium" style={{ color: NAVY }}>{row.totalVolume.toFixed(0)}t</td>
                  <td className="px-4 py-2.5">
                    <span className={`font-semibold ${row.avgMarginPct >= 30 ? "text-emerald-600" : row.avgMarginPct >= 24 ? "text-amber-600" : "text-red-500"}`}>
                      {row.avgMarginPct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">CAD {(row.totalMarginCAD / 1000).toFixed(0)}K</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}