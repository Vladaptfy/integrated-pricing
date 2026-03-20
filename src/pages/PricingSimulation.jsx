import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from "recharts";
import { RefreshCw } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";

const SEGMENTS = ["All Segments", "A", "B", "C", "D"];

const PRESETS = [
  { label: "Price +5%",        price: 5,  cost: 0,  vol: 0  },
  { label: "+10% RM Shock",    price: 0,  cost: 10, vol: 0  },
  { label: "Price Compression",price: -5, cost: 5,  vol: 10 },
  { label: "Volume Growth",    price: 2,  cost: 0,  vol: 15 },
  { label: "Inflationary",     price: 4,  cost: 8,  vol: -5 },
  { label: "Margin Defence",   price: 8,  cost: 5,  vol: -8 },
];

function Lever({ label, value, onChange, min, max, step, positiveIsGood = true }) {
  const color = value > 0
    ? (positiveIsGood ? LIME : MAGENTA)
    : value < 0
    ? (positiveIsGood ? MAGENTA : LIME)
    : "#9ca3af";
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <label className="text-xs font-semibold text-gray-600">{label}</label>
        <span className="text-sm font-bold tabular-nums" style={{ color }}>
          {value > 0 ? "+" : ""}{value}%
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{ accentColor: LIME }} />
      <div className="flex justify-between text-xs text-gray-300 mt-1">
        <span>{min}%</span><span>0</span><span>+{max}%</span>
      </div>
    </div>
  );
}

function ImpactKpi({ label, mainValue, sub, positive, active }) {
  const borderColor = !active ? "#e5e7eb" : positive ? LIME : MAGENTA;
  const valueColor = !active ? "#4b5563" : positive ? "#104a85" : MAGENTA;
  return (
    <div className="bg-white rounded-xl border-2 p-4 shadow-sm transition-all" style={{ borderColor }}>
      <p className="text-xs font-semibold text-gray-400 mb-1 uppercase tracking-wide">{label}</p>
      <p className="font-bold text-sm leading-tight" style={{ color: valueColor }}>{mainValue}</p>
      <p className="text-xs text-gray-400 mt-1">{sub}</p>
    </div>
  );
}

const fmtK = (n) => `CAD ${(n / 1000).toFixed(0)}K`;
const fmtDelta = (n) => n >= 0
  ? `+CAD ${(n / 1000).toFixed(0)}K`
  : `-CAD ${(Math.abs(n) / 1000).toFixed(0)}K`;

export default function PricingSimulation() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupScope, setGroupScope] = useState("All");
  const [speciesScope, setSpeciesScope] = useState("All");
  const [segmentScope, setSegmentScope] = useState("All Segments");
  const [priceChg, setPriceChg] = useState(0);
  const [costChg, setCostChg] = useState(0);
  const [volChg, setVolChg] = useState(0);

  useEffect(() => {
    base44.entities.RealizedSale.list("-sale_date", 500)
      .then(setSales)
      .finally(() => setLoading(false));
  }, []);

  const reset = () => { setPriceChg(0); setCostChg(0); setVolChg(0); setGroupScope("All"); setSpeciesScope("All"); setSegmentScope("All Segments"); };

  const groupOptions = useMemo(() => ["All", ...new Set(sales.map(s => s.product_group_l1).filter(Boolean))], [sales]);
  const speciesOptions = useMemo(() => ["All", ...new Set(sales.map(s => s.species_l1).filter(Boolean))], [sales]);

  const scoped = useMemo(() => sales.filter(s => {
    const mG = groupScope === "All" || s.product_group_l1 === groupScope;
    const mSp = speciesScope === "All" || s.species_l1 === speciesScope;
    const mS = segmentScope === "All Segments" || s.customer_segment === segmentScope;
    return mG && mSp && mS;
  }), [sales, groupScope, speciesScope, segmentScope]);

  const baseline = useMemo(() => {
    const revenue = scoped.reduce((s, r) => s + (r.realized_net_price || 0) * (r.volume_tonnes || 0), 0);
    const margin_cad = scoped.reduce((s, r) => s + (r.realized_margin_cad || 0), 0);
    const volume = scoped.reduce((s, r) => s + (r.volume_tonnes || 0), 0);
    return { revenue, margin_cad, volume, margin_pct: revenue > 0 ? (margin_cad / revenue) * 100 : 0 };
  }, [scoped]);

  const scenario = useMemo(() => {
    const revenue = scoped.reduce((s, r) => {
      const p = (r.realized_net_price || 0) * (1 + priceChg / 100);
      const v = (r.volume_tonnes || 0) * (1 + volChg / 100);
      return s + p * v;
    }, 0);
    const margin_cad = scoped.reduce((s, r) => {
      const p = (r.realized_net_price || 0) * (1 + priceChg / 100);
      const c = (r.total_cost || 0) * (1 + costChg / 100);
      const v = (r.volume_tonnes || 0) * (1 + volChg / 100);
      return s + (p - c) * v;
    }, 0);
    return {
      revenue, margin_cad,
      rev_delta: revenue - baseline.revenue,
      margin_delta: margin_cad - baseline.margin_cad,
      margin_pct: revenue > 0 ? (margin_cad / revenue) * 100 : 0,
    };
  }, [scoped, priceChg, costChg, volChg, baseline]);

  const groupData = useMemo(() => {
    const groups = [...new Set(scoped.map(s => s.product_group_l1).filter(Boolean))];
    return groups.map(grp => {
      const rows = scoped.filter(s => s.product_group_l1 === grp);
      const baseRev = rows.reduce((s, r) => s + (r.realized_net_price || 0) * (r.volume_tonnes || 0), 0);
      const baseMarg = rows.reduce((s, r) => s + (r.realized_margin_cad || 0), 0);
      const newRev = rows.reduce((s, r) => {
        const p = (r.realized_net_price || 0) * (1 + priceChg / 100);
        const v = (r.volume_tonnes || 0) * (1 + volChg / 100);
        return s + p * v;
      }, 0);
      const newMarg = rows.reduce((s, r) => {
        const p = (r.realized_net_price || 0) * (1 + priceChg / 100);
        const c = (r.total_cost || 0) * (1 + costChg / 100);
        const v = (r.volume_tonnes || 0) * (1 + volChg / 100);
        return s + (p - c) * v;
      }, 0);
      return {
        group: grp,
        baseRevK: Math.round(baseRev / 1000),
        scenRevK: Math.round(newRev / 1000),
        baseMargPct: baseRev > 0 ? (baseMarg / baseRev) * 100 : 0,
        scenMargPct: newRev > 0 ? (newMarg / newRev) * 100 : 0,
        revDelta: newRev - baseRev,
        margDelta: (newRev > 0 ? (newMarg / newRev) * 100 : 0) - (baseRev > 0 ? (baseMarg / baseRev) * 100 : 0),
      };
    }).sort((a, b) => b.baseRevK - a.baseRevK);
  }, [scoped, priceChg, costChg, volChg]);

  const hasChanges = priceChg !== 0 || costChg !== 0 || volChg !== 0;
  const baseVolK = baseline.volume * (1 + volChg / 100);

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Pricing Impact Simulation</h1>
          <p className="text-sm text-gray-400 mt-0.5">Adjust levers to model financial impact across your portfolio · based on realized sales</p>
        </div>
        <button onClick={reset}
          className="flex items-center gap-2 text-sm font-medium text-gray-500 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-50">
          <RefreshCw className="w-4 h-4" /> Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Controls */}
        <div className="space-y-4">
          {/* Scope */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-400">Portfolio Scope</h3>
            <div>
             <label className="block text-xs font-semibold text-gray-500 mb-1.5">Product Group L1</label>
             <select value={groupScope} onChange={e => setGroupScope(e.target.value)}
               className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none text-gray-700">
               {groupOptions.map(g => <option key={g}>{g}</option>)}
             </select>
            </div>
            <div>
             <label className="block text-xs font-semibold text-gray-500 mb-1.5">Species L1</label>
             <select value={speciesScope} onChange={e => setSpeciesScope(e.target.value)}
               className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none text-gray-700">
               {speciesOptions.map(s => <option key={s}>{s}</option>)}
             </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Customer Segment</label>
              <select value={segmentScope} onChange={e => setSegmentScope(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none text-gray-700">
                {SEGMENTS.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2 leading-relaxed">
              <strong className="text-gray-600">{scoped.length}</strong> records in scope ·{" "}
              <strong className="text-gray-600">{fmtK(baseline.revenue)}</strong> baseline revenue ·{" "}
              <strong className="text-gray-600">{baseline.margin_pct.toFixed(1)}%</strong> avg margin
            </div>
          </div>

          {/* Levers */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-6">
            <h3 className="font-bold text-xs uppercase tracking-wide text-gray-400">Scenario Levers</h3>
            <Lever label="Price Change" value={priceChg} onChange={setPriceChg} min={-20} max={20} step={0.5} positiveIsGood={true} />
            <Lever label="RM / Cost Change" value={costChg} onChange={setCostChg} min={-30} max={30} step={0.5} positiveIsGood={false} />
            <Lever label="Volume Change" value={volChg} onChange={setVolChg} min={-40} max={40} step={1} positiveIsGood={true} />

            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">Quick Presets</p>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESETS.map(p => (
                  <button key={p.label}
                    onClick={() => { setPriceChg(p.price); setCostChg(p.cost); setVolChg(p.vol); }}
                    className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:border-gray-400 hover:bg-gray-50 text-left transition-colors">
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Results */}
        <div className="lg:col-span-2 space-y-4">
          {/* KPI row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <ImpactKpi label="Revenue Impact"
              mainValue={hasChanges ? fmtDelta(scenario.rev_delta) : "—"}
              sub={`${fmtK(scenario.revenue)} vs ${fmtK(baseline.revenue)}`}
              positive={scenario.rev_delta >= 0} active={hasChanges} />
            <ImpactKpi label="Margin $ Impact"
              mainValue={hasChanges ? fmtDelta(scenario.margin_delta) : "—"}
              sub={`${fmtK(scenario.margin_cad)} vs ${fmtK(baseline.margin_cad)}`}
              positive={scenario.margin_delta >= 0} active={hasChanges} />
            <ImpactKpi label="Scenario Margin %"
              mainValue={`${scenario.margin_pct.toFixed(1)}%`}
              sub={`Δ ${(scenario.margin_pct - baseline.margin_pct).toFixed(1)}pp vs baseline`}
              positive={scenario.margin_pct >= baseline.margin_pct} active={hasChanges} />
            <ImpactKpi label="Volume (tonnes)"
              mainValue={`${(baseVolK / 1000).toFixed(1)}Kt`}
              sub={`Baseline: ${(baseline.volume / 1000).toFixed(1)}Kt`}
              positive={volChg >= 0} active={hasChanges} />
          </div>

          {/* Chart */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Revenue by Product Group L1</h3>
              <span className="text-xs text-gray-400">CAD thousands</span>
            </div>
            <p className="text-xs text-gray-400 mb-4">Baseline vs Scenario</p>
            {loading ? (
              <div className="h-52 bg-gray-50 rounded-lg animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={groupData} barGap={3}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="group" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="K" />
                  <Tooltip formatter={(v) => `CAD ${v}K`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="baseRevK" name="Baseline" fill={NAVY} opacity={0.45} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="scenRevK" name="Scenario" fill={hasChanges ? LIME : NAVY} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Breakdown table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-50">
              <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Margin Impact by Product Group L1</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    {["Group L1", "Baseline Rev.", "Scenario Rev.", "Rev. Δ", "Baseline Margin%", "Scenario Margin%", "Margin Δ"].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array(4).fill(0).map((_, i) => (
                      <tr key={i}><td colSpan={7} className="px-4 py-2.5"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
                    ))
                  ) : groupData.map(row => (
                    <tr key={row.group} className="border-t border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-2.5 font-medium text-gray-800">{row.group}</td>
                      <td className="px-4 py-2.5 text-gray-500">CAD {row.baseRevK}K</td>
                      <td className="px-4 py-2.5 font-medium" style={{ color: NAVY }}>CAD {row.scenRevK}K</td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs font-semibold ${row.revDelta >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {row.revDelta >= 0 ? "+" : ""}CAD {(row.revDelta / 1000).toFixed(0)}K
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-gray-500">{row.baseMargPct.toFixed(1)}%</td>
                      <td className="px-4 py-2.5">
                        <span className={`font-semibold ${row.scenMargPct >= row.baseMargPct ? "text-emerald-600" : "text-red-500"}`}>
                          {row.scenMargPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs font-semibold ${row.margDelta >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {row.margDelta >= 0 ? "+" : ""}{row.margDelta.toFixed(1)}pp
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Insight callout */}
          {hasChanges && (
            <div className="rounded-xl border p-4 flex items-start gap-3" style={scenario.margin_delta >= 0 ? { background: "#becd3415", borderColor: "#becd34" } : { background: "#fff1f2", borderColor: MAGENTA }}>
              <span className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: scenario.margin_delta >= 0 ? LIME : MAGENTA }} />
              <div>
                <p className={`text-sm font-semibold ${scenario.margin_delta >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                  {scenario.margin_delta >= 0
                    ? `This scenario adds ${fmtDelta(scenario.margin_delta)} in margin across the scoped portfolio.`
                    : `This scenario erodes margin by CAD ${(Math.abs(scenario.margin_delta) / 1000).toFixed(0)}K — consider a price recovery strategy.`}
                </p>
                <p className="text-xs mt-1 text-gray-500">
                  {[
                    priceChg !== 0 && `Price ${priceChg > 0 ? "+" : ""}${priceChg}%`,
                    costChg !== 0 && `Cost ${costChg > 0 ? "+" : ""}${costChg}%`,
                    volChg !== 0 && `Volume ${volChg > 0 ? "+" : ""}${volChg}%`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}