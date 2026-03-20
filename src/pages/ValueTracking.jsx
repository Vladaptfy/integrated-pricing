import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ReferenceLine
} from "recharts";
import { TrendingUp, TrendingDown, Minus, ChevronDown } from "lucide-react";

const NAVY    = "#104a85";
const MAGENTA = "#c70d6d";
const LIME    = "#becd34";
const EMERALD = "#059669";
const AMBER   = "#d97706";

const DIMS = [
  { key: "product_name",      label: "Product" },
  { key: "customer_segment",  label: "Segment" },
  { key: "product_group_l1",  label: "Product Group" },
  { key: "species_l1",        label: "Species" },
  { key: "region",            label: "Region" },
];

const PALETTE = [NAVY, MAGENTA, EMERALD, AMBER, "#7c3aed", "#0891b2", "#dc2626", LIME];

function fmt(n) {
  if (n == null || isNaN(n)) return "—";
  return n >= 1000 ? `$${(n / 1000).toFixed(1)}K` : `$${n.toFixed(0)}`;
}
function pct(n) {
  if (n == null || isNaN(n)) return "—";
  return `${n.toFixed(1)}%`;
}
function avg(arr, key) {
  const vals = arr.map(r => r[key]).filter(v => v != null && !isNaN(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

// Assign a rough "period" label from a date string
function toPeriod(dateStr) {
  if (!dateStr) return "Unknown";
  const d = new Date(dateStr);
  if (isNaN(d)) return "Unknown";
  const y = d.getFullYear();
  const q = Math.ceil((d.getMonth() + 1) / 3);
  return `${y} Q${q}`;
}

// Sort period labels chronologically
function sortPeriods(periods) {
  return [...periods].sort((a, b) => {
    const [ya, qa] = a.split(" Q");
    const [yb, qb] = b.split(" Q");
    return ya !== yb ? +ya - +yb : +qa - +qb;
  });
}

function DeltaBadge({ value, unit = "" }) {
  if (value == null || isNaN(value)) return null;
  const pos = value >= 0;
  const Icon = pos ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${pos ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
      <Icon className="w-3 h-3" />
      {pos ? "+" : ""}{value.toFixed(1)}{unit}
    </span>
  );
}

function KpiCard({ label, value, sub, delta, deltaUnit, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className="text-xl font-bold" style={{ color: color || NAVY }}>{value}</p>
      <div className="flex items-center gap-2 mt-1">
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
        {delta != null && <DeltaBadge value={delta} unit={deltaUnit} />}
      </div>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-32">
      <p className="font-semibold text-gray-700 mb-1.5">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block flex-shrink-0" style={{ background: p.color }} />
            <span className="text-gray-500">{p.name}</span>
          </span>
          <span className="font-bold text-gray-800">
            {typeof p.value === "number" ? (p.name?.toLowerCase().includes("margin") ? `${p.value.toFixed(1)}%` : `$${p.value.toFixed(0)}`) : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export default function ValueTracking() {
  const [sales, setSales]       = useState([]);
  const [prices, setPrices]     = useState([]);
  const [loading, setLoading]   = useState(true);
  const [dim, setDim]           = useState("customer_segment");
  const [view, setView]         = useState("trend");   // trend | breakdown | margin

  useEffect(() => {
    Promise.all([
      base44.entities.RealizedSale.list("-sale_date", 500),
      base44.entities.PriceRecord.list("-valid_from", 500),
    ]).then(([s, p]) => {
      setSales(s);
      setPrices(p);
    }).finally(() => setLoading(false));
  }, []);

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    if (!sales.length) return {};
    const avgNetPrice   = avg(sales, "realized_net_price");
    const avgListPrice  = avg(sales, "list_price");
    const avgMargin     = avg(sales, "realized_margin_pct");
    const avgDiscount   = avg(sales, "discount_applied_pct");
    const avgRealization= avg(sales, "price_realization_pct");

    // Half-split to compare recent vs older
    const half = Math.floor(sales.length / 2);
    const recent = sales.slice(0, half);
    const older  = sales.slice(half);
    const marginDelta   = avg(recent, "realized_margin_pct") - avg(older, "realized_margin_pct");
    const priceDelta    = avg(recent, "realized_net_price")  - avg(older, "realized_net_price");
    const discountDelta = avg(recent, "discount_applied_pct")- avg(older, "discount_applied_pct");

    return { avgNetPrice, avgListPrice, avgMargin, avgDiscount, avgRealization, marginDelta, priceDelta, discountDelta };
  }, [sales]);

  // ── Trend over time ───────────────────────────────────────────────────────
  const trendData = useMemo(() => {
    const byPeriod = {};
    sales.forEach(r => {
      const p = toPeriod(r.sale_date);
      if (!byPeriod[p]) byPeriod[p] = { period: p, netPrices: [], margins: [], discounts: [], realizationPcts: [] };
      if (r.realized_net_price != null) byPeriod[p].netPrices.push(r.realized_net_price);
      if (r.realized_margin_pct != null) byPeriod[p].margins.push(r.realized_margin_pct);
      if (r.discount_applied_pct != null) byPeriod[p].discounts.push(r.discount_applied_pct);
      if (r.price_realization_pct != null) byPeriod[p].realizationPcts.push(r.price_realization_pct);
    });
    const mean = arr => arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : null;
    return sortPeriods(Object.keys(byPeriod)).map(p => ({
      period: p,
      "Net Price":         mean(byPeriod[p].netPrices),
      "Margin %":          mean(byPeriod[p].margins),
      "Avg Discount %":    mean(byPeriod[p].discounts),
      "Price Realization": mean(byPeriod[p].realizationPcts),
      _count:              byPeriod[p].netPrices.length,
    }));
  }, [sales]);

  // ── Breakdown by selected dimension ──────────────────────────────────────
  const breakdownData = useMemo(() => {
    const byDim = {};
    sales.forEach(r => {
      const k = r[dim] || "Unknown";
      if (!byDim[k]) byDim[k] = { name: k, netPrices: [], margins: [], discounts: [], volumes: [], listPrices: [] };
      if (r.realized_net_price != null) byDim[k].netPrices.push(r.realized_net_price);
      if (r.realized_margin_pct != null) byDim[k].margins.push(r.realized_margin_pct);
      if (r.discount_applied_pct != null) byDim[k].discounts.push(r.discount_applied_pct);
      if (r.volume_tonnes != null) byDim[k].volumes.push(r.volume_tonnes);
      if (r.list_price != null) byDim[k].listPrices.push(r.list_price);
    });
    return Object.values(byDim).map(d => ({
      name: d.name,
      "Net Price":      d.netPrices.length   ? +(d.netPrices.reduce((a,b)=>a+b,0)/d.netPrices.length).toFixed(1) : 0,
      "List Price":     d.listPrices.length  ? +(d.listPrices.reduce((a,b)=>a+b,0)/d.listPrices.length).toFixed(1) : 0,
      "Margin %":       d.margins.length     ? +(d.margins.reduce((a,b)=>a+b,0)/d.margins.length).toFixed(1) : 0,
      "Avg Discount %": d.discounts.length   ? +(d.discounts.reduce((a,b)=>a+b,0)/d.discounts.length).toFixed(1) : 0,
      "Volume (t)":     d.volumes.reduce((a,b)=>a+b,0),
    })).sort((a, b) => b["Net Price"] - a["Net Price"]);
  }, [sales, dim]);

  // ── Margin distribution by dim ────────────────────────────────────────────
  const marginBreakdown = useMemo(() => {
    return breakdownData
      .map(d => ({ name: d.name, margin: d["Margin %"], discount: d["Avg Discount %"], netPrice: d["Net Price"] }))
      .sort((a, b) => b.margin - a.margin);
  }, [breakdownData]);

  // ── Trend split by dim (top 5 values only) ────────────────────────────────
  const dimTrendData = useMemo(() => {
    const topKeys = breakdownData.slice(0, 5).map(d => d.name);
    const byPeriod = {};
    sales.forEach(r => {
      const p = toPeriod(r.sale_date);
      const k = r[dim] || "Unknown";
      if (!topKeys.includes(k)) return;
      if (!byPeriod[p]) byPeriod[p] = { period: p };
      if (!byPeriod[p][`${k}_vals`]) byPeriod[p][`${k}_vals`] = [];
      if (r.realized_net_price != null) byPeriod[p][`${k}_vals`].push(r.realized_net_price);
    });
    const periods = sortPeriods(Object.keys(byPeriod));
    return periods.map(p => {
      const row = { period: p };
      topKeys.forEach(k => {
        const vals = byPeriod[p]?.[`${k}_vals`] || [];
        row[k] = vals.length ? +(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1) : null;
      });
      return row;
    });
  }, [sales, dim, breakdownData]);

  const topKeys = breakdownData.slice(0, 5).map(d => d.name);

  // ── Summary table ─────────────────────────────────────────────────────────
  const tableData = useMemo(() => breakdownData, [breakdownData]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-64 bg-gray-100 rounded-lg animate-pulse" />
        <div className="grid grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
        <div className="h-72 bg-gray-100 rounded-xl animate-pulse" />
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
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Price Performance History</h1>
          <p className="text-sm text-gray-400 mt-0.5">Historical trends in pricing, margins, discounts & realization across the portfolio</p>
        </div>
        {/* View toggle */}
        <div className="flex items-center rounded-lg overflow-hidden border border-gray-200 text-xs font-semibold bg-white">
          {[["trend","Trend Over Time"],["breakdown","By Dimension"],["product","By Product"],["margin","Margin Deep-Dive"]].map(([v, l]) => (
            <button key={v} onClick={() => setView(v)}
              className="px-3 py-2 transition-colors"
              style={view === v ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      {hasData ? (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <KpiCard label="Avg Net Price"       value={fmt(kpis.avgNetPrice)}    sub="per tonne" delta={kpis.priceDelta}    deltaUnit="/t" color={NAVY} />
          <KpiCard label="Avg Margin"          value={pct(kpis.avgMargin)}      sub="realized"  delta={kpis.marginDelta}   deltaUnit="pp" color={kpis.avgMargin >= 30 ? EMERALD : AMBER} />
          <KpiCard label="Avg Discount"        value={pct(kpis.avgDiscount)}    sub="applied"   delta={kpis.discountDelta} deltaUnit="pp" color={NAVY} />
          <KpiCard label="Price Realization"   value={pct(kpis.avgRealization)} sub="vs list"   color={kpis.avgRealization >= 90 ? EMERALD : AMBER} />
          <KpiCard label="Transactions"        value={sales.length.toLocaleString()} sub="sales records" color={NAVY} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-400">
          <p className="font-semibold text-gray-600 mb-1">No sales data yet</p>
          <p className="text-sm">Import realized sales records to see historical pricing analytics.</p>
        </div>
      )}

      {hasData && (
        <>
          {/* ── TREND VIEW ─────────────────────────────────────────────────── */}
          {view === "trend" && (
            <div className="space-y-5">
              {/* Net Price & Margin trend */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Average Net Price Over Time</h3>
                  <p className="text-xs text-gray-400 mb-4">CAD per tonne · quarterly</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor={NAVY} stopOpacity={0.15} />
                          <stop offset="95%" stopColor={NAVY} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="Net Price" stroke={NAVY} fill="url(#priceGrad)" strokeWidth={2} dot={{ r: 3 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Margin % Over Time</h3>
                  <p className="text-xs text-gray-400 mb-4">Realized gross margin % · quarterly</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="marginGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%"  stopColor={EMERALD} stopOpacity={0.2} />
                          <stop offset="95%" stopColor={EMERALD} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                      <YAxis tick={{ fontSize: 10 }} unit="%" />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={30} stroke="#d1fae5" strokeDasharray="4 3" label={{ value: "Target 30%", fontSize: 9, fill: EMERALD }} />
                      <Area type="monotone" dataKey="Margin %" stroke={EMERALD} fill="url(#marginGrad)" strokeWidth={2} dot={{ r: 3 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Discount & Price Realization */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Avg Discount Applied Over Time</h3>
                  <p className="text-xs text-gray-400 mb-4">% off list price · lower is better</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                      <YAxis tick={{ fontSize: 10 }} unit="%" />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Avg Discount %" fill={MAGENTA} radius={[3, 3, 0, 0]} opacity={0.8} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Price Realization Over Time</h3>
                  <p className="text-xs text-gray-400 mb-4">Net price as % of list · target ≥ 90%</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                      <YAxis tick={{ fontSize: 10 }} unit="%" domain={[60, 105]} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine y={90} stroke="#d1fae5" strokeDasharray="4 3" label={{ value: "90% target", fontSize: 9, fill: EMERALD }} />
                      <Line type="monotone" dataKey="Price Realization" stroke={AMBER} strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* ── BREAKDOWN VIEW ─────────────────────────────────────────────── */}
          {view === "breakdown" && (
            <div className="space-y-5">
              {/* Dim selector */}
              <div className="flex gap-1.5 flex-wrap">
                {DIMS.map(d => (
                  <button key={d.key} onClick={() => setDim(d.key)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
                    style={dim === d.key ? { background: NAVY, color: "#fff" } : { background: "#f3f4f6", color: "#6b7280" }}>
                    By {d.label}
                  </button>
                ))}
              </div>

              {/* Net Price by Dim */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Avg Net Price by {DIMS.find(d=>d.key===dim)?.label}</h3>
                  <p className="text-xs text-gray-400 mb-4">CAD per tonne · average realized</p>
                  <ResponsiveContainer width="100%" height={Math.max(220, breakdownData.length * 38)}>
                    <BarChart data={breakdownData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="Net Price" fill={NAVY} radius={[0, 3, 3, 0]} />
                      <Bar dataKey="List Price" fill={`${NAVY}44`} radius={[0, 3, 3, 0]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Net Price Trend — Top 5 {DIMS.find(d=>d.key===dim)?.label}s</h3>
                  <p className="text-xs text-gray-400 mb-4">CAD per tonne · quarterly avg</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={dimTrendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      {topKeys.map((k, i) => (
                        <Line key={k} type="monotone" dataKey={k} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={false} connectNulls />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Volume by Dim */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Volume by {DIMS.find(d=>d.key===dim)?.label}</h3>
                <p className="text-xs text-gray-400 mb-4">Total tonnes sold</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={breakdownData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-15} textAnchor="end" height={48} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="Volume (t)" fill={LIME} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Summary Table */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-50">
                  <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Summary Table — by {DIMS.find(d=>d.key===dim)?.label}</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        {[DIMS.find(d=>d.key===dim)?.label, "List Price", "Net Price", "Margin %", "Avg Discount", "Volume (t)"].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.map((row, i) => (
                        <tr key={i} className="border-t border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-800">{row.name}</td>
                          <td className="px-4 py-3 text-gray-500">${row["List Price"]?.toFixed(0) || "—"}</td>
                          <td className="px-4 py-3 font-bold" style={{ color: NAVY }}>${row["Net Price"]?.toFixed(0) || "—"}</td>
                          <td className="px-4 py-3">
                            <span className={`font-semibold ${row["Margin %"] >= 30 ? "text-emerald-600" : row["Margin %"] >= 20 ? "text-amber-600" : "text-red-500"}`}>
                              {row["Margin %"]?.toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500">{row["Avg Discount %"]?.toFixed(1)}%</td>
                          <td className="px-4 py-3 text-gray-500">{row["Volume (t)"]?.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── PRODUCT VIEW ────────────────────────────────────────────────── */}
          {view === "product" && (
            <div className="space-y-5">
              {/* Net Price by Product */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Avg Net Price by Product</h3>
                <p className="text-xs text-gray-400 mb-4">CAD per tonne · average realized</p>
                <ResponsiveContainer width="100%" height={Math.max(300, breakdownData.length * 30)}>
                  <BarChart data={breakdownData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={140} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="Net Price" fill={NAVY} radius={[0, 3, 3, 0]} />
                    <Bar dataKey="List Price" fill={`${NAVY}44`} radius={[0, 3, 3, 0]} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Margin & Discount by Product */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Margin % by Product</h3>
                  <p className="text-xs text-gray-400 mb-4">Realized gross margin · target 30%</p>
                  <ResponsiveContainer width="100%" height={Math.max(220, marginBreakdown.length * 30)}>
                    <BarChart data={marginBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={140} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine x={30} stroke={EMERALD} strokeDasharray="4 3" />
                      <Bar dataKey="margin" name="Margin %" fill={NAVY} radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Discount vs Margin by Product</h3>
                  <p className="text-xs text-gray-400 mb-4">High discount → lower margin correlation</p>
                  <ResponsiveContainer width="100%" height={Math.max(220, marginBreakdown.length * 30)}>
                    <BarChart data={marginBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} width={140} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="margin"   name="Margin %"   fill={EMERALD}  radius={[0, 3, 3, 0]} />
                      <Bar dataKey="discount" name="Discount %"  fill={MAGENTA}  radius={[0, 3, 3, 0]} opacity={0.7} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Volume by Product */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Volume by Product</h3>
                <p className="text-xs text-gray-400 mb-4">Total tonnes sold</p>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={breakdownData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-15} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="Volume (t)" fill={LIME} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Product Summary Table */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-50">
                  <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Product Performance Summary</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        {["Product", "List Price", "Net Price", "Margin %", "Avg Discount", "Volume (t)"].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.map((row, i) => (
                        <tr key={i} className="border-t border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-800">{row.name}</td>
                          <td className="px-4 py-3 text-gray-500">${row["List Price"]?.toFixed(0) || "—"}</td>
                          <td className="px-4 py-3 font-bold" style={{ color: NAVY }}>${row["Net Price"]?.toFixed(0) || "—"}</td>
                          <td className="px-4 py-3">
                            <span className={`font-semibold ${row["Margin %"] >= 30 ? "text-emerald-600" : row["Margin %"] >= 20 ? "text-amber-600" : "text-red-500"}`}>
                              {row["Margin %"]?.toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500">{row["Avg Discount %"]?.toFixed(1)}%</td>
                          <td className="px-4 py-3 text-gray-500">{row["Volume (t)"]?.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ── MARGIN DEEP-DIVE ────────────────────────────────────────────── */}
          {view === "margin" && (
            <div className="space-y-5">
              {/* Dim selector */}
              <div className="flex gap-1.5 flex-wrap">
                {DIMS.map(d => (
                  <button key={d.key} onClick={() => setDim(d.key)}
                    className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
                    style={dim === d.key ? { background: NAVY, color: "#fff" } : { background: "#f3f4f6", color: "#6b7280" }}>
                    By {d.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Margin % by dim */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Margin % by {DIMS.find(d=>d.key===dim)?.label}</h3>
                  <p className="text-xs text-gray-400 mb-4">Realized gross margin · dashed = 30% target</p>
                  <ResponsiveContainer width="100%" height={Math.max(220, marginBreakdown.length * 40)}>
                    <BarChart data={marginBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
                      <Tooltip content={<CustomTooltip />} />
                      <ReferenceLine x={30} stroke={EMERALD} strokeDasharray="4 3" />
                      <Bar dataKey="margin" name="Margin %" fill={NAVY} radius={[0, 3, 3, 0]}
                        label={{ position: "right", formatter: v => `${v.toFixed(1)}%`, fontSize: 9, fill: "#6b7280" }} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Discount vs Margin scatter-style bar */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                  <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Discount vs Margin by {DIMS.find(d=>d.key===dim)?.label}</h3>
                  <p className="text-xs text-gray-400 mb-4">High discount → lower margin correlation</p>
                  <ResponsiveContainer width="100%" height={Math.max(220, marginBreakdown.length * 40)}>
                    <BarChart data={marginBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis type="number" tick={{ fontSize: 10 }} unit="%" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="margin"   name="Margin %"   fill={EMERALD}  radius={[0, 3, 3, 0]} />
                      <Bar dataKey="discount" name="Discount %"  fill={MAGENTA}  radius={[0, 3, 3, 0]} opacity={0.7} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Margin trend over time (all vs top dim) */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Margin % Trend by {DIMS.find(d=>d.key===dim)?.label} (Top 5)</h3>
                <p className="text-xs text-gray-400 mb-4">Quarterly realized margin % — split by {DIMS.find(d=>d.key===dim)?.label?.toLowerCase()}</p>
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={(() => {
                    const topK = marginBreakdown.slice(0, 5).map(d => d.name);
                    const byPeriod = {};
                    sales.forEach(r => {
                      const p = toPeriod(r.sale_date);
                      const k = r[dim] || "Unknown";
                      if (!topK.includes(k)) return;
                      if (!byPeriod[p]) byPeriod[p] = { period: p };
                      if (!byPeriod[p][`${k}_vals`]) byPeriod[p][`${k}_vals`] = [];
                      if (r.realized_margin_pct != null) byPeriod[p][`${k}_vals`].push(r.realized_margin_pct);
                    });
                    return sortPeriods(Object.keys(byPeriod)).map(p => {
                      const row = { period: p };
                      topK.forEach(k => {
                        const vals = byPeriod[p]?.[`${k}_vals`] || [];
                        row[k] = vals.length ? +(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1) : null;
                      });
                      return row;
                    });
                  })()}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={40} />
                    <YAxis tick={{ fontSize: 10 }} unit="%" />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={30} stroke="#d1fae5" strokeDasharray="4 3" label={{ value: "30% target", fontSize: 9, fill: EMERALD }} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {marginBreakdown.slice(0, 5).map((d, i) => (
                      <Line key={d.name} type="monotone" dataKey={d.name} stroke={PALETTE[i % PALETTE.length]} strokeWidth={2} dot={false} connectNulls />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}