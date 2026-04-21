import { useState, useEffect, useMemo, Fragment } from "react";
import { base44 } from "@/api/base44Client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine
} from "recharts";
import { AlertTriangle, CheckCircle, Info, AlertOctagon, ChevronDown, ChevronRight, SlidersHorizontal } from "lucide-react";

const Filter = SlidersHorizontal;

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const AMBER = "#d97706";

const FAMILIES = ["All", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS = ["All", "Strategic", "Key Account", "Standard", "Small/Medium"];
const REGIONS  = ["All", "Ontario", "Quebec", "British Columbia", "Alberta", "Manitoba", "Saskatchewan", "Atlantic"];

// ── stats helpers ──────────────────────────────────────────────
function stats(arr) {
  if (!arr.length) return { mean: 0, median: 0, std: 0, min: 0, max: 0, cv: 0, p10: 0, p90: 0 };
  const sorted = [...arr].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = arr.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
  const std = Math.sqrt(arr.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  const cv = mean > 0 ? (std / mean) * 100 : 0; // coefficient of variation %
  const p10 = sorted[Math.floor(n * 0.1)];
  const p90 = sorted[Math.floor(n * 0.9)];
  return { mean, median, std, min: sorted[0], max: sorted[n - 1], cv, p10, p90, n };
}

// ── flag severity ──────────────────────────────────────────────
function flagSeverity(cv, spreadPct) {
  if (cv > 25 || spreadPct > 40) return "High";
  if (cv > 12 || spreadPct > 20) return "Medium";
  return "Low";
}

function severityStyle(s) {
  if (s === "High")   return { color: MAGENTA,  bg: "bg-red-50",    border: "border-red-200",    badge: "bg-red-100 text-red-700",    icon: AlertOctagon };
  if (s === "Medium") return { color: AMBER,    bg: "bg-amber-50",  border: "border-amber-200",  badge: "bg-amber-100 text-amber-700", icon: AlertTriangle };
  return                     { color: "#6b7280", bg: "bg-gray-50",   border: "border-gray-200",   badge: "bg-gray-100 text-gray-500",   icon: Info };
}

// ── dispersion computation ─────────────────────────────────────
function computeDispersion(sales, groupField, labelField) {
  const map = {};
  sales.forEach(r => {
    const k = r[groupField];
    if (!k) return;
    if (!map[k]) map[k] = { key: k, label: r[labelField] || k, prices: [], rows: [] };
    if (r.invoiced_price > 0) { map[k].prices.push(r.invoiced_price); map[k].rows.push(r); }
  });
  return Object.values(map)
    .filter(d => d.prices.length >= 3)
    .map(d => {
      const s = stats(d.prices);
      const spreadPct = s.mean > 0 ? ((s.max - s.min) / s.mean) * 100 : 0;
      const sev = flagSeverity(s.cv, spreadPct);
      return {
        ...d, ...s,
        spreadPct: parseFloat(spreadPct.toFixed(1)),
        sev,
        outliers: d.rows.filter(r => Math.abs(r.invoiced_price - s.mean) > 2 * s.std),
      };
    })
    .sort((a, b) => b.cv - a.cv);
}

// ── cross-customer coherence (same product, diff customers) ────
function computeCrossCustomer(sales) {
  // group by product_name
  const byProduct = {};
  sales.forEach(r => {
    if (!r.product_name || !r.invoiced_price) return;
    if (!byProduct[r.product_name]) byProduct[r.product_name] = [];
    byProduct[r.product_name].push(r);
  });
  // for each product, compute per-customer avg and flag large gaps
  const flags = [];
  Object.entries(byProduct).forEach(([product, rows]) => {
    const custMap = {};
    rows.forEach(r => {
      if (!custMap[r.customer_name]) custMap[r.customer_name] = [];
      custMap[r.customer_name].push(r.invoiced_price);
    });
    if (Object.keys(custMap).length < 2) return;
    const custAvgs = Object.entries(custMap).map(([cust, prices]) => ({
      customer: cust,
      avg: prices.reduce((s, v) => s + v, 0) / prices.length,
      n: prices.length
    }));
    const allAvgs = custAvgs.map(c => c.avg);
    const s = stats(allAvgs);
    if (s.cv < 8) return; // below threshold – coherent
    const spreadPct = s.mean > 0 ? ((s.max - s.min) / s.mean) * 100 : 0;
    const sev = flagSeverity(s.cv, spreadPct);
    const highest = custAvgs.sort((a, b) => b.avg - a.avg)[0];
    const lowest  = custAvgs.sort((a, b) => a.avg - b.avg)[0];
    flags.push({
      product,
      custCount: custAvgs.length,
      cv: parseFloat(s.cv.toFixed(1)),
      spreadPct: parseFloat(spreadPct.toFixed(1)),
      meanPrice: parseFloat(s.mean.toFixed(2)),
      highest, lowest, sev,
      explanation: `Same product "${product}" is sold to ${custAvgs.length} customers with a ${spreadPct.toFixed(0)}% price spread (CV ${s.cv.toFixed(1)}%). Highest avg: CAD ${highest.avg.toFixed(2)} (${highest.customer}), lowest: CAD ${lowest.avg.toFixed(2)} (${lowest.customer}).`
    });
  });
  return flags.sort((a, b) => b.cv - a.cv);
}

// ── outlier records ────────────────────────────────────────────
function computeOutlierRecords(sales) {
  // per product, flag individual records > 2.5 std from mean
  const byProduct = {};
  sales.forEach(r => {
    if (!r.product_name || !r.invoiced_price) return;
    if (!byProduct[r.product_name]) byProduct[r.product_name] = [];
    byProduct[r.product_name].push(r);
  });
  const flagged = [];
  Object.entries(byProduct).forEach(([product, rows]) => {
    if (rows.length < 4) return;
    const prices = rows.map(r => r.invoiced_price);
    const s = stats(prices);
    rows.forEach(r => {
      const z = s.std > 0 ? Math.abs(r.invoiced_price - s.mean) / s.std : 0;
      if (z > 2.5) {
        const direction = r.invoiced_price > s.mean ? "above" : "below";
        flagged.push({
          ...r, product, z: parseFloat(z.toFixed(2)),
          direction, meanPrice: parseFloat(s.mean.toFixed(2)),
          devPct: parseFloat(((Math.abs(r.invoiced_price - s.mean) / s.mean) * 100).toFixed(1)),
          sev: z > 3.5 ? "High" : "Medium"
        });
      }
    });
  });
  return flagged.sort((a, b) => b.z - a.z);
}

// ── mini box-plot bar (min/p10/median/p90/max) ─────────────────
function MiniSpread({ min, p10, median, p90, max, mean }) {
  if (!max || max === min) return <span className="text-gray-300 text-xs">—</span>;
  const range = max - min || 1;
  const pct = v => `${((v - min) / range) * 100}%`;
  return (
    <div className="relative h-3 rounded-full bg-gray-100 w-full min-w-24 my-1">
      {/* IQR box */}
      <div className="absolute top-0 h-full rounded" style={{
        left: pct(p10), width: `calc(${pct(p90)} - ${pct(p10)})`,
        background: NAVY + "40"
      }} />
      {/* median */}
      <div className="absolute top-0 h-full w-0.5 rounded" style={{ left: pct(median), background: NAVY }} />
      {/* mean */}
      <div className="absolute top-0 h-full w-0.5 rounded" style={{ left: pct(mean), background: MAGENTA }} />
    </div>
  );
}

const DISPERSION_TABS = [
  { key: "product",  label: "By Product",  groupField: "product_name",     labelField: "product_name" },
  { key: "customer", label: "By Customer", groupField: "customer_name",     labelField: "customer_name" },
  { key: "family",   label: "By Family",   groupField: "product_family",    labelField: "product_family" },
  { key: "region",   label: "By Region",   groupField: "region",            labelField: "region" },
];

export default function PricingCoherence() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [familyFilter, setFamilyFilter] = useState("All");
  const [segmentFilter, setSegmentFilter] = useState("All");
  const [regionFilter, setRegionFilter] = useState("All");
  const [minTxn, setMinTxn] = useState(3);
  const [dispTab, setDispTab] = useState("product");
  const [expandedDisp, setExpandedDisp] = useState(null);
  const [expandedFlag, setExpandedFlag] = useState(null);
  const [flagTab, setFlagTab] = useState("cross_customer"); // "cross_customer" | "outliers"

  useEffect(() => {
    base44.entities.RealizedSale.list("-sale_date", 2000)
      .then(data => setSales(data.map(r => ({ ...r, invoiced_price: Number(r.invoiced_price) || 0 }))))
      .finally(() => setLoading(false));
  }, []);

  const scoped = useMemo(() => sales.filter(s => {
    const mF = familyFilter  === "All" || s.product_family    === familyFilter;
    const mS = segmentFilter === "All" || s.customer_segment  === segmentFilter;
    const mR = regionFilter  === "All" || s.region            === regionFilter;
    return mF && mS && mR && s.invoiced_price > 0;
  }), [sales, familyFilter, segmentFilter, regionFilter]);

  const currentDispTab = DISPERSION_TABS.find(t => t.key === dispTab);
  const dispersion = useMemo(() =>
    computeDispersion(scoped, currentDispTab.groupField, currentDispTab.labelField).filter(d => d.n >= minTxn),
    [scoped, currentDispTab, minTxn]);

  const crossCustomerFlags = useMemo(() => computeCrossCustomer(scoped), [scoped]);
  const outlierRecords     = useMemo(() => computeOutlierRecords(scoped), [scoped]);

  const highCount   = dispersion.filter(d => d.sev === "High").length;
  const medCount    = dispersion.filter(d => d.sev === "Medium").length;
  const totalFlagged = crossCustomerFlags.filter(f => f.sev !== "Low").length + outlierRecords.filter(r => r.sev === "High").length;

  // top-12 bar chart data
  const barData = dispersion.slice(0, 12).map(d => ({
    name: d.label.length > 14 ? d.label.slice(0, 14) + "…" : d.label,
    cv: parseFloat(d.cv.toFixed(1)),
    spread: d.spreadPct,
    sev: d.sev,
  }));

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">

      {/* ── Header ── */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>
            Governance
          </span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Pricing Coherence Checker</h1>
        <p className="text-sm text-gray-400 mt-0.5">
          Detect price dispersion, cross-customer inconsistency, and outlier transactions — diagnostic view only
        </p>
      </div>

      {/* ── Section 1: Filters & Scope ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-4 h-4" style={{ color: NAVY }} />
          <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Filters & Scope</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Product Family</label>
            <select value={familyFilter} onChange={e => setFamilyFilter(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none bg-white text-gray-700">
              {FAMILIES.map(f => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Customer Segment</label>
            <select value={segmentFilter} onChange={e => setSegmentFilter(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none bg-white text-gray-700">
              {SEGMENTS.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Region</label>
            <select value={regionFilter} onChange={e => setRegionFilter(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none bg-white text-gray-700">
              {REGIONS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Min. Transactions</label>
            <select value={minTxn} onChange={e => setMinTxn(parseInt(e.target.value))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none bg-white text-gray-700">
              {[3, 5, 10, 20].map(n => <option key={n} value={n}>{n}+</option>)}
            </select>
          </div>
        </div>

        {/* Scope summary */}
        <div className="mt-4 flex flex-wrap gap-3">
          {[
            { label: "Transactions in scope", value: scoped.length },
            { label: "Unique products", value: new Set(scoped.map(s => s.product_name)).size },
            { label: "Unique customers", value: new Set(scoped.map(s => s.customer_name)).size },
            { label: "High dispersion groups", value: highCount, alert: highCount > 0 },
            { label: "Flagged coherence issues", value: totalFlagged, alert: totalFlagged > 0 },
          ].map(({ label, value, alert }) => (
            <div key={label} className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs ${alert ? "border-red-200 bg-red-50" : "border-gray-200 bg-gray-50"}`}>
              <span className={`font-bold text-sm ${alert ? "text-red-600" : "text-gray-700"}`}>{value}</span>
              <span className="text-gray-500">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Section 2: Pricing Dispersion Diagnostics ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Pricing Dispersion Diagnostics</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Coefficient of Variation (CV%) measures price spread relative to mean. High CV = inconsistent pricing.
            The bar shows min–p90 range (blue = P10–P90 band; red line = mean; blue line = median).
          </p>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-gray-100 bg-gray-50">
          {DISPERSION_TABS.map(t => (
            <button key={t.key} onClick={() => { setDispTab(t.key); setExpandedDisp(null); }}
              className="px-4 py-2.5 text-xs font-medium transition-colors border-b-2"
              style={dispTab === t.key
                ? { borderColor: NAVY, color: NAVY, background: "#fff" }
                : { borderColor: "transparent", color: "#6b7280" }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Chart */}
        <div className="px-5 pt-5">
          {loading ? <div className="h-48 bg-gray-50 rounded-lg animate-pulse mb-4" /> : barData.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-gray-300 text-xs mb-4">Not enough data with current filters</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={barData} margin={{ top: 5, right: 30, bottom: 30, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10 }} unit="%" label={{ value: "CV %", angle: -90, position: "insideLeft", fontSize: 10, fill: "#9ca3af" }} />
                <Tooltip formatter={(v) => `${v}%`} labelStyle={{ fontSize: 11 }} />
                <ReferenceLine y={25} stroke={MAGENTA}     strokeDasharray="4 4" label={{ value: "High (25%)", position: "right", fontSize: 9, fill: MAGENTA }} />
                <ReferenceLine y={12} stroke={AMBER}       strokeDasharray="4 4" label={{ value: "Medium (12%)", position: "right", fontSize: 9, fill: AMBER }} />
                <Bar dataKey="cv" name="CV %" radius={[3, 3, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.sev === "High" ? MAGENTA : entry.sev === "Medium" ? AMBER : "#93c5fd"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {["Group", "Txns", "Mean Price", "Min", "Max", "Price Spread", "CV %", "Spread Range", "Severity", ""].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={10} className="px-4 py-2.5"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
                ))
              ) : dispersion.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-xs text-gray-400">No groups meet the minimum transaction threshold in scope.</td></tr>
              ) : dispersion.slice(0, 20).map(d => {
                const ss = severityStyle(d.sev);
                const Icon = ss.icon;
                return (
                  <Fragment key={d.key}>
                    <tr onClick={() => setExpandedDisp(expandedDisp === d.key ? null : d.key)}
                      className="border-t border-gray-50 hover:bg-gray-50 cursor-pointer">
                      <td className="px-4 py-3 font-medium text-gray-800">{d.label}</td>
                      <td className="px-4 py-3 text-gray-500">{d.n}</td>
                      <td className="px-4 py-3 text-gray-700">CAD {d.mean.toFixed(2)}</td>
                      <td className="px-4 py-3 text-gray-500">CAD {d.min.toFixed(2)}</td>
                      <td className="px-4 py-3 text-gray-500">CAD {d.max.toFixed(2)}</td>
                      <td className="px-4 py-3 font-semibold" style={{ color: d.sev === "High" ? MAGENTA : d.sev === "Medium" ? AMBER : "#6b7280" }}>
                        {d.spreadPct}%
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold" style={{ color: d.sev === "High" ? MAGENTA : d.sev === "Medium" ? AMBER : "#6b7280" }}>
                          {d.cv.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-32">
                        <MiniSpread {...d} />
                        <div className="flex justify-between text-xs text-gray-300 mt-0.5">
                          <span>CAD {d.min.toFixed(0)}</span>
                          <span>CAD {d.max.toFixed(0)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${ss.badge}`}>
                          <Icon className="w-3 h-3" /> {d.sev}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-300">
                        {expandedDisp === d.key ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </td>
                    </tr>
                    {expandedDisp === d.key && (
                      <tr className="bg-gray-50">
                        <td colSpan={10} className="px-6 py-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs mb-3">
                            {[
                              ["Median",  `CAD ${d.median.toFixed(2)}`],
                              ["Std Dev", `CAD ${d.std.toFixed(2)}`],
                              ["P10",     `CAD ${d.p10.toFixed(2)}`],
                              ["P90",     `CAD ${d.p90.toFixed(2)}`],
                            ].map(([k, v]) => (
                              <div key={k} className="bg-white rounded-lg border border-gray-100 p-3">
                                <p className="text-gray-400">{k}</p>
                                <p className="font-semibold text-gray-700 mt-0.5">{v}</p>
                              </div>
                            ))}
                          </div>
                          {d.outliers.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-gray-600 mb-2">
                                {d.outliers.length} transaction(s) more than 2σ from the mean:
                              </p>
                              <div className="space-y-1.5">
                                {d.outliers.slice(0, 5).map((r, i) => (
                                  <div key={i} className="flex items-center gap-3 bg-white border border-amber-200 rounded-lg px-3 py-2 text-xs">
                                    <span className="text-gray-500">{r.sale_date}</span>
                                    <span className="font-medium text-gray-700">{r.customer_name}</span>
                                    <span className="font-bold" style={{ color: r.invoiced_price > d.mean ? "#059669" : MAGENTA }}>
                                      CAD {r.invoiced_price?.toFixed(2)}
                                    </span>
                                    <span className="text-gray-400">vs mean CAD {d.mean.toFixed(2)}</span>
                                    <span className="font-semibold" style={{ color: AMBER }}>
                                      {r.invoiced_price > d.mean ? "+" : "-"}{Math.abs(((r.invoiced_price - d.mean) / d.mean) * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Section 3: Flagged Coherence Issues ── */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h2 className="font-semibold text-sm" style={{ color: NAVY }}>Flagged Coherence Issues</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Specific patterns where pricing governance may be weak — cross-customer inconsistency and statistical outliers
          </p>
        </div>

        {/* Flag type tabs */}
        <div className="flex border-b border-gray-100 bg-gray-50">
          {[
            { key: "cross_customer", label: `Cross-Customer Gaps (${crossCustomerFlags.filter(f => f.sev !== "Low").length})` },
            { key: "outliers",       label: `Statistical Outliers (${outlierRecords.filter(r => r.sev === "High").length})` },
          ].map(t => (
            <button key={t.key} onClick={() => setFlagTab(t.key)}
              className="px-4 py-2.5 text-xs font-medium transition-colors border-b-2"
              style={flagTab === t.key
                ? { borderColor: MAGENTA, color: MAGENTA, background: "#fff" }
                : { borderColor: "transparent", color: "#6b7280" }}>
              {t.label}
            </button>
          ))}
        </div>

        {flagTab === "cross_customer" && (
          <div>
            <div className="px-5 py-3 bg-amber-50 border-b border-amber-100">
              <p className="text-xs text-amber-700">
                <strong>What this shows:</strong> Products sold to multiple customers at significantly different average prices.
                Same product, different treatment — this may reflect legitimate segmentation or pricing governance gaps.
              </p>
            </div>
            {loading ? (
              <div className="p-6 space-y-2">{Array(3).fill(0).map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}</div>
            ) : crossCustomerFlags.filter(f => f.sev !== "Low").length === 0 ? (
              <div className="py-10 text-center">
                <CheckCircle className="w-8 h-8 mx-auto mb-2" style={{ color: "#059669" }} />
                <p className="text-sm text-gray-500">No significant cross-customer pricing gaps detected.</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {crossCustomerFlags.filter(f => f.sev !== "Low").map((f, i) => {
                  const ss = severityStyle(f.sev);
                  const Icon = ss.icon;
                  const isExp = expandedFlag === `cc_${i}`;
                  return (
                    <div key={i}>
                      <button className="w-full flex items-start gap-4 px-5 py-4 hover:bg-gray-50 text-left"
                        onClick={() => setExpandedFlag(isExp ? null : `cc_${i}`)}>
                        <div className={`p-2 rounded-lg border flex-shrink-0 ${ss.bg} ${ss.border}`}>
                          <Icon className="w-4 h-4" style={{ color: ss.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <p className="font-semibold text-sm text-gray-800">{f.product}</p>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ss.badge}`}>{f.sev}</span>
                            <span className="text-xs text-gray-400">{f.custCount} customers · {f.spreadPct}% price spread · CV {f.cv}%</span>
                          </div>
                          <p className="text-xs text-gray-500 leading-relaxed">{f.explanation}</p>
                        </div>
                        {isExp ? <ChevronDown className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" /> : <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" />}
                      </button>
                      {isExp && (
                        <div className="px-5 pb-4 bg-gray-50 border-t border-gray-100">
                          <p className="text-xs font-semibold text-gray-600 mb-3 mt-3">Suggested actions:</p>
                          <ul className="space-y-1.5 text-xs text-gray-600">
                            <li className="flex items-start gap-2"><span style={{ color: NAVY }}>→</span> Review whether the price difference reflects an intentional segment or volume discount policy</li>
                            <li className="flex items-start gap-2"><span style={{ color: NAVY }}>→</span> If unintentional, raise a price alignment proposal for {f.lowest.customer} vs {f.highest.customer}</li>
                            <li className="flex items-start gap-2"><span style={{ color: NAVY }}>→</span> Check whether a Business Rule for cross-customer price parity should be applied to "{f.product}"</li>
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {flagTab === "outliers" && (
          <div>
            <div className="px-5 py-3 bg-red-50 border-b border-red-100">
              <p className="text-xs text-red-700">
                <strong>What this shows:</strong> Individual sale transactions where the invoiced price is more than 2.5 standard deviations from the product mean.
                These may indicate data errors, unapproved exceptions, or one-off deals that bypassed governance.
              </p>
            </div>
            {loading ? (
              <div className="p-6 space-y-2">{Array(3).fill(0).map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}</div>
            ) : outlierRecords.filter(r => r.sev === "High").length === 0 ? (
              <div className="py-10 text-center">
                <CheckCircle className="w-8 h-8 mx-auto mb-2" style={{ color: "#059669" }} />
                <p className="text-sm text-gray-500">No extreme outlier transactions detected.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      {["Date", "Customer", "Product", "Invoiced Price", "Product Mean", "Deviation", "Direction", "Z-Score", "Sev."].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {outlierRecords.filter(r => r.sev === "High").slice(0, 30).map((r, i) => {
                      const ss = severityStyle(r.sev);
                      return (
                        <tr key={i} className="border-t border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-2.5 text-gray-500 text-xs whitespace-nowrap">{r.sale_date}</td>
                          <td className="px-4 py-2.5 font-medium text-gray-800">{r.customer_name}</td>
                          <td className="px-4 py-2.5 text-gray-600">{r.product_name}</td>
                          <td className="px-4 py-2.5 font-bold" style={{ color: r.direction === "above" ? "#059669" : MAGENTA }}>
                            CAD {r.invoiced_price?.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-gray-500">CAD {r.meanPrice.toFixed(2)}</td>
                          <td className="px-4 py-2.5 font-semibold" style={{ color: AMBER }}>
                            {r.direction === "above" ? "+" : "-"}{r.devPct}%
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${r.direction === "above" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                              {r.direction === "above" ? "▲ Above" : "▼ Below"} mean
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs font-bold" style={{ color: r.z > 3.5 ? MAGENTA : AMBER }}>
                            z = {r.z}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ss.badge}`}>{r.sev}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}