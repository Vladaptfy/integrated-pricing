import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, LineChart, Line, Legend, AreaChart, Area
} from "recharts";
import { Plus, X, Save, Calendar, TrendingUp, TrendingDown, Target, Award } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";

const FAMILIES = ["Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS = ["All", "Strategic", "Key Account", "Standard", "Small/Medium"];
const REGIONS = ["All", "Ontario", "Quebec", "British Columbia", "Alberta", "Manitoba", "Saskatchewan", "Atlantic"];
const STATUSES = ["All", "Planned", "Active", "Completed", "Cancelled"];

const emptyPromo = {
  name: "", description: "", promo_code: "", status: "Planned",
  start_date: "", end_date: "", discount_pct: 0,
  product_family: "Beef Cattle", customer_segment: "All", region: "All",
  target_volume_uplift_pct: 0, actual_volume_uplift_pct: 0,
  baseline_volume_tonnes: 0, promo_volume_tonnes: 0,
  baseline_margin_pct: 0, promo_margin_pct: 0,
  baseline_revenue_cad: 0, promo_revenue_cad: 0,
  revenue_impact_cad: 0, margin_impact_cad: 0, roi_pct: 0, notes: ""
};

function statusStyle(s) {
  return s === "Active"    ? { bg: "bg-emerald-100", text: "text-emerald-700" }
    : s === "Completed" ? { bg: "bg-blue-100",    text: "text-blue-700" }
    : s === "Planned"   ? { bg: "bg-amber-100",   text: "text-amber-700" }
    :                     { bg: "bg-gray-100",    text: "text-gray-500" };
}

function durationDays(start, end) {
  if (!start || !end) return "—";
  const d = Math.round((new Date(end) - new Date(start)) / 86400000);
  return `${d}d`;
}

function KpiCard({ label, value, sub, positive }) {
  const col = positive === undefined ? NAVY : positive ? "#059669" : MAGENTA;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <p className="text-xs text-gray-400 font-medium mb-2">{label}</p>
      <p className="text-xl font-bold" style={{ color: col }}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}

export default function PromotionEffectiveness() {
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [editPromo, setEditPromo] = useState(null);
  const [form, setForm] = useState(emptyPromo);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = () => base44.entities.Promotion.list("-start_date", 200).then(setPromos).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const filtered = useMemo(() =>
    statusFilter === "All" ? promos : promos.filter(p => p.status === statusFilter),
    [promos, statusFilter]);

  const completed = promos.filter(p => p.status === "Completed");
  const active = promos.filter(p => p.status === "Active");

  const kpis = useMemo(() => {
    const avgUplift = completed.length ? completed.reduce((s, p) => s + (p.actual_volume_uplift_pct || 0), 0) / completed.length : 0;
    const avgROI = completed.filter(p => p.roi_pct).length
      ? completed.reduce((s, p) => s + (p.roi_pct || 0), 0) / completed.filter(p => p.roi_pct).length : 0;
    const totalRevImpact = completed.reduce((s, p) => s + (p.revenue_impact_cad || 0), 0);
    const totalMarginImpact = completed.reduce((s, p) => s + (p.margin_impact_cad || 0), 0);
    const hitRate = completed.length ? completed.filter(p => (p.actual_volume_uplift_pct || 0) >= (p.target_volume_uplift_pct || 0)).length / completed.length * 100 : 0;
    const best = [...completed].sort((a, b) => (b.actual_volume_uplift_pct || 0) - (a.actual_volume_uplift_pct || 0))[0];
    const worst = [...completed].filter(p => p.roi_pct != null).sort((a, b) => (a.roi_pct || 0) - (b.roi_pct || 0))[0];
    return { avgUplift, avgROI, totalRevImpact, totalMarginImpact, hitRate, best, worst };
  }, [completed]);

  const historicalTimeline = useMemo(() =>
    [...completed]
      .filter(p => p.end_date && p.margin_impact_cad != null)
      .sort((a, b) => new Date(a.end_date) - new Date(b.end_date))
      .map(p => ({
        name: p.name.length > 16 ? p.name.slice(0, 16) + "…" : p.name,
        date: p.end_date,
        marginImpact: Math.round((p.margin_impact_cad || 0) / 1000),
        revenueImpact: Math.round((p.revenue_impact_cad || 0) / 1000),
        roi: parseFloat((p.roi_pct || 0).toFixed(0)),
        beatTarget: (p.actual_volume_uplift_pct || 0) >= (p.target_volume_uplift_pct || 0),
        discount: p.discount_pct,
        actualUplift: p.actual_volume_uplift_pct,
        targetUplift: p.target_volume_uplift_pct,
      })),
    [completed]);

  const cumulativeData = useMemo(() =>
    historicalTimeline.reduce((acc, p) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].cumMargin : 0;
      return [...acc, { ...p, cumMargin: parseFloat((prev + p.marginImpact).toFixed(1)) }];
    }, []),
    [historicalTimeline]);

  const upliftChartData = useMemo(() =>
    completed.slice(0, 10).map(p => ({
      name: p.name.length > 16 ? p.name.slice(0, 16) + "…" : p.name,
      target: p.target_volume_uplift_pct || 0,
      actual: p.actual_volume_uplift_pct || 0,
    })), [completed]);

  const roiChartData = useMemo(() =>
    completed.filter(p => p.roi_pct).slice(0, 10).map(p => ({
      name: p.name.length > 14 ? p.name.slice(0, 14) + "…" : p.name,
      roi: parseFloat((p.roi_pct || 0).toFixed(1)),
      discount: p.discount_pct || 0,
    })), [completed]);

  const openNew = () => { setEditPromo(null); setForm(emptyPromo); setShowForm(true); };
  const openEdit = (p) => { setEditPromo(p); setForm(p); setShowForm(true); };

  const handleSave = async () => {
    setSaving(true);
    if (editPromo?.id) {
      await base44.entities.Promotion.update(editPromo.id, form);
    } else {
      await base44.entities.Promotion.create({ ...form, promo_code: `PROMO-${Date.now().toString().slice(-5)}` });
    }
    setSaving(false);
    setShowForm(false);
    load();
  };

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
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Promotion Effectiveness</h1>
          <p className="text-sm text-gray-400 mt-0.5">Track individual promotion cycles · volume uplift · margin & ROI</p>
        </div>
        <button onClick={openNew}
          className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-lg"
          style={{ background: MAGENTA }}>
          <Plus className="w-4 h-4" /> New Promotion
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard label="Active Promotions" value={active.length} sub="Currently running" />
        <KpiCard label="Completed" value={completed.length} sub="Historical promotions" />
        <KpiCard label="Avg Volume Uplift" value={`${kpis.avgUplift.toFixed(1)}%`} sub="Across completed promos" positive={kpis.avgUplift > 0} />
        <KpiCard label="Avg ROI" value={`${kpis.avgROI.toFixed(0)}%`} sub="Margin $ / discount cost" positive={kpis.avgROI > 100} />
        <KpiCard label="Total Margin Generated" value={`CAD ${((kpis.totalMarginImpact || 0) / 1000).toFixed(0)}K`} sub="Net across all promotions" positive={kpis.totalMarginImpact > 0} />
        <KpiCard label="Target Hit Rate" value={`${(kpis.hitRate || 0).toFixed(0)}%`} sub="Promos beating volume target" positive={kpis.hitRate > 60} />
      </div>

      {/* Historical Performance Timeline */}
      {completed.length > 1 && (
        <div className="space-y-5">
          <div>
            <h2 className="font-semibold text-base" style={{ color: NAVY }}>Historical Performance Timeline</h2>
            <p className="text-xs text-gray-400 mt-0.5">Profit and revenue generated by each completed promotion, sorted chronologically</p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Margin & Revenue Impact per Promotion</h3>
              <p className="text-xs text-gray-400 mb-4">CAD thousands · negative bars = value destruction</p>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={historicalTimeline} margin={{ top: 5, right: 10, bottom: 55, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-40} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 10 }} unit="K" />
                  <Tooltip formatter={(v, n) => [`CAD ${v}K`, n]} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <ReferenceLine y={0} stroke="#9ca3af" />
                  <Bar dataKey="marginImpact" name="Margin Impact" fill={NAVY} radius={[3,3,0,0]} />
                  <Bar dataKey="revenueImpact" name="Revenue Impact" fill={LIME} radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Cumulative Margin Contribution</h3>
              <p className="text-xs text-gray-400 mb-4">Running total of margin CAD generated — slope shows momentum</p>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={cumulativeData} margin={{ top: 5, right: 10, bottom: 55, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-40} textAnchor="end" interval={0} />
                  <YAxis tick={{ fontSize: 10 }} unit="K" />
                  <Tooltip formatter={(v) => [`CAD ${v}K`, "Cumulative Margin"]} />
                  <ReferenceLine y={0} stroke="#9ca3af" />
                  <Area type="monotone" dataKey="cumMargin" name="Cumulative Margin" stroke={MAGENTA} fill={MAGENTA + "22"} strokeWidth={2} dot={{ fill: MAGENTA, r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* History summary table */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-50 flex items-center justify-between">
              <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Promotion History — Summary Table</h3>
              <div className="flex items-center gap-3 text-xs text-gray-400">
                <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />Beat target</span>
                <span className="flex items-center gap-1"><span className="inline-block w-2 h-2 rounded-full bg-red-400" />Missed</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    {["Promotion","End Date","Disc %","Actual Uplift","vs Target","Margin Impact","Revenue Impact","ROI","Verdict"].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historicalTimeline.map((p, i) => {
                    const upliftDelta = p.actualUplift != null ? p.actualUplift - (p.targetUplift || 0) : null;
                    return (
                      <tr key={i} className={`border-t border-gray-50 hover:bg-gray-50 ${!p.beatTarget ? "bg-red-50/20" : ""}`}>
                        <td className="px-4 py-2.5 font-medium text-gray-800">{p.name}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-500 whitespace-nowrap">{p.date}</td>
                        <td className="px-4 py-2.5 font-semibold" style={{ color: MAGENTA }}>{p.discount}%</td>
                        <td className="px-4 py-2.5 font-semibold" style={{ color: (p.actualUplift || 0) >= 0 ? "#059669" : MAGENTA }}>
                          {p.actualUplift != null ? `+${p.actualUplift.toFixed(1)}%` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-medium" style={{ color: upliftDelta >= 0 ? "#059669" : MAGENTA }}>
                          {upliftDelta != null ? `${upliftDelta >= 0 ? "▲" : "▼"} ${Math.abs(upliftDelta).toFixed(1)}pp` : "—"}
                        </td>
                        <td className="px-4 py-2.5 font-semibold" style={{ color: p.marginImpact >= 0 ? "#059669" : MAGENTA }}>
                          {p.marginImpact >= 0 ? "+" : ""}CAD {p.marginImpact}K
                        </td>
                        <td className="px-4 py-2.5 text-gray-600">+CAD {p.revenueImpact}K</td>
                        <td className="px-4 py-2.5">
                          <span className={`font-semibold ${p.roi >= 100 ? "text-emerald-600" : p.roi >= 50 ? "text-amber-600" : "text-red-500"}`}>
                            {p.roi}%
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p.beatTarget ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"}`}>
                            {p.beatTarget ? "✓ Beat" : "✗ Missed"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      {completed.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Volume Uplift: Target vs Actual</h3>
            <p className="text-xs text-gray-400 mb-4">Completed promotions — did they hit the target?</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={upliftChartData} margin={{ top: 5, right: 10, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" />
                <YAxis tick={{ fontSize: 10 }} unit="%" />
                <Tooltip formatter={v => `${v}%`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="target" name="Target %" fill="#e5e7eb" radius={[3,3,0,0]} />
                <Bar dataKey="actual" name="Actual %" fill={NAVY} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
            <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>ROI by Promotion</h3>
            <p className="text-xs text-gray-400 mb-4">Margin $ generated per discount dollar invested</p>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={roiChartData} margin={{ top: 5, right: 10, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" />
                <YAxis tick={{ fontSize: 10 }} unit="%" />
                <Tooltip formatter={v => `${v}%`} />
                <ReferenceLine y={100} stroke={MAGENTA} strokeDasharray="4 4"
                  label={{ value: "Break-even", position: "right", fontSize: 9, fill: MAGENTA }} />
                <Bar dataKey="roi" name="ROI %" fill={LIME} radius={[3,3,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-1.5 flex-wrap">
        {STATUSES.map(s => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
            style={statusFilter === s ? { background: NAVY, color: "#fff" } : { background: "#f3f4f6", color: "#6b7280" }}>
            {s}
            {s !== "All" && <span className="ml-1 opacity-60">({promos.filter(p => p.status === s).length})</span>}
          </button>
        ))}
      </div>

      {/* Promotions table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {["Promotion", "Period", "Discount", "Segment / Family", "Volume Uplift", "ROI", "Revenue Impact", "Status", ""].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(4).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={9} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400 text-xs">No promotions found. Create your first promotion to start tracking.</td></tr>
              ) : filtered.map(p => {
                const ss = statusStyle(p.status);
                const upliftDelta = (p.actual_volume_uplift_pct || 0) - (p.target_volume_uplift_pct || 0);
                return (
                  <tr key={p.id} className="border-t border-gray-50 hover:bg-gray-50 cursor-pointer" onClick={() => setSelected(selected?.id === p.id ? null : p)}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">{p.name}</p>
                      <p className="text-xs text-gray-400">{p.promo_code}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                      {p.start_date} → {p.end_date || "Open"}<br />
                      <span className="text-gray-300">{durationDays(p.start_date, p.end_date)}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold" style={{ color: MAGENTA }}>{p.discount_pct}%</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      <p>{p.customer_segment}</p>
                      <p className="text-gray-400">{p.product_family}</p>
                    </td>
                    <td className="px-4 py-3">
                      {p.status === "Completed" ? (
                        <div>
                          <span className={`font-semibold text-sm ${(p.actual_volume_uplift_pct || 0) >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                            {p.actual_volume_uplift_pct >= 0 ? "+" : ""}{p.actual_volume_uplift_pct?.toFixed(1)}%
                          </span>
                          <p className="text-xs" style={{ color: upliftDelta >= 0 ? "#059669" : MAGENTA }}>
                            {upliftDelta >= 0 ? "▲" : "▼"} {Math.abs(upliftDelta).toFixed(1)}pp vs target
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">Target: +{p.target_volume_uplift_pct || 0}%</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {p.roi_pct != null && p.roi_pct > 0 ? (
                        <span className={`font-semibold ${p.roi_pct >= 100 ? "text-emerald-600" : "text-amber-600"}`}>
                          {p.roi_pct.toFixed(0)}%
                        </span>
                      ) : <span className="text-gray-300 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {p.revenue_impact_cad != null ? (
                        <span className={`font-medium ${p.revenue_impact_cad >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {p.revenue_impact_cad >= 0 ? "+" : ""}CAD {(p.revenue_impact_cad / 1000).toFixed(0)}K
                        </span>
                      ) : <span className="text-gray-300 text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ss.bg} ${ss.text}`}>{p.status}</span>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={e => { e.stopPropagation(); openEdit(p); }}
                        className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1 rounded border border-gray-200">Edit</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Expanded row */}
        {selected && (
          <div className="border-t border-gray-100 px-6 py-5 bg-gray-50">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              {[
                ["Baseline Volume", `${selected.baseline_volume_tonnes || "—"} t`],
                ["Promo Volume", `${selected.promo_volume_tonnes || "—"} t`],
                ["Baseline Margin %", `${selected.baseline_margin_pct || "—"}%`],
                ["Promo Margin %", `${selected.promo_margin_pct || "—"}%`],
                ["Baseline Revenue", `CAD ${((selected.baseline_revenue_cad || 0) / 1000).toFixed(0)}K`],
                ["Promo Revenue", `CAD ${((selected.promo_revenue_cad || 0) / 1000).toFixed(0)}K`],
                ["Margin Impact", `CAD ${((selected.margin_impact_cad || 0) / 1000).toFixed(0)}K`],
                ["Region", selected.region || "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className="text-xs text-gray-400">{k}</p>
                  <p className="font-semibold text-gray-800">{v}</p>
                </div>
              ))}
              {selected.notes && (
                <div className="col-span-2 md:col-span-4">
                  <p className="text-xs text-gray-400">Notes</p>
                  <p className="text-sm text-gray-600">{selected.notes}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-screen overflow-y-auto m-4">
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ background: NAVY }}>
              <h2 className="text-white font-bold">{editPromo ? "Edit Promotion" : "New Promotion"}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-white/60 hover:text-white" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              {[
                ["Promotion Name", "name", "text", "col-span-2"],
                ["Description", "description", "text", "col-span-2"],
                ["Status", "status", "select:Planned,Active,Completed,Cancelled", ""],
                ["Promo Code", "promo_code", "text", ""],
                ["Start Date", "start_date", "date", ""],
                ["End Date", "end_date", "date", ""],
                ["Discount %", "discount_pct", "number", ""],
                ["Target Volume Uplift %", "target_volume_uplift_pct", "number", ""],
                ["Product Family", "product_family", `select:${FAMILIES.join(",")}`, ""],
                ["Customer Segment", "customer_segment", `select:${SEGMENTS.join(",")}`, ""],
                ["Region", "region", `select:${REGIONS.join(",")}`, ""],
                ["Actual Volume Uplift %", "actual_volume_uplift_pct", "number", ""],
                ["Baseline Volume (t)", "baseline_volume_tonnes", "number", ""],
                ["Promo Volume (t)", "promo_volume_tonnes", "number", ""],
                ["Baseline Margin %", "baseline_margin_pct", "number", ""],
                ["Promo Margin %", "promo_margin_pct", "number", ""],
                ["Baseline Revenue (CAD)", "baseline_revenue_cad", "number", ""],
                ["Promo Revenue (CAD)", "promo_revenue_cad", "number", ""],
                ["Revenue Impact (CAD)", "revenue_impact_cad", "number", ""],
                ["Margin Impact (CAD)", "margin_impact_cad", "number", ""],
                ["ROI %", "roi_pct", "number", ""],
                ["Notes", "notes", "text", "col-span-2"],
              ].map(([label, key, type, cls]) => {
                const isSelect = type.startsWith("select:");
                const opts = isSelect ? type.replace("select:", "").split(",") : [];
                return (
                  <div key={key} className={cls || ""}>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">{label}</label>
                    {isSelect ? (
                      <select value={form[key] || ""} onChange={e => set(key, e.target.value)}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                        {opts.map(o => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input type={type} value={form[key] || ""} onChange={e => set(key, type === "number" ? parseFloat(e.target.value) || 0 : e.target.value)}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-3 px-6 py-4 border-t border-gray-100">
              <button onClick={() => setShowForm(false)} className="flex-1 text-sm font-medium py-2 border border-gray-200 rounded-lg text-gray-500">Cancel</button>
              <button onClick={handleSave} disabled={saving || !form.name}
                className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold text-white py-2 rounded-lg disabled:opacity-40"
                style={{ background: MAGENTA }}>
                <Save className="w-4 h-4" />{saving ? "Saving…" : "Save Promotion"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}