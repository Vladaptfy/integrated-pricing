import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend, Cell
} from "recharts";
import { Lightbulb, TrendingUp, Users, Package, Clock, ChevronRight, Star } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";

// Given realized sales, compute opportunity scores per key
// Elasticity proxy: among records, does higher discount correlate with higher volume?
// Also consider: margin headroom (how far above floor), realization gap, volume variability
function computeOpportunities(sales, groupKey, labelKey) {
  const map = {};
  sales.forEach(r => {
    const k = r[groupKey];
    if (!k) return;
    if (!map[k]) map[k] = {
      key: k, label: r[labelKey] || k,
      records: [], totalVol: 0, totalMarginCAD: 0,
      discounts: [], margins: [], volumes: [], realizations: []
    };
    const d = map[k];
    d.records.push(r);
    d.totalVol += r.volume_tonnes || 0;
    d.totalMarginCAD += r.realized_margin_cad || 0;
    d.discounts.push(r.discount_applied_pct || 0);
    d.margins.push(r.realized_margin_pct || 0);
    d.volumes.push(r.volume_tonnes || 0);
    d.realizations.push(r.price_realization_pct || 100);
  });

  return Object.values(map).filter(d => d.records.length >= 3).map(d => {
    const n = d.records.length;
    const avgDisc = d.discounts.reduce((s, v) => s + v, 0) / n;
    const avgMarg = d.margins.reduce((s, v) => s + v, 0) / n;
    const avgVol = d.totalVol / n;
    const avgReal = d.realizations.reduce((s, v) => s + v, 0) / n;

    // Simple elasticity: correlate discount with volume
    const mx = avgDisc;
    const my = avgVol;
    const ssxy = d.discounts.reduce((s, v, i) => s + (v - mx) * (d.volumes[i] - my), 0);
    const ssxx = d.discounts.reduce((s, v) => s + (v - mx) ** 2, 0);
    const elasticity = ssxx > 0 ? ssxy / ssxx : 0; // volume gained per 1% discount

    // Margin headroom: how much room above floor (approximated by avg margin vs 30% threshold)
    const marginHeadroom = Math.max(0, avgMarg - 30); // pp above floor

    // Volume variability: high variance = more room to grow with promo
    const volMean = d.totalVol / n;
    const volStd = Math.sqrt(d.volumes.reduce((s, v) => s + (v - volMean) ** 2, 0) / n);

    // Realization gap: customers paying near list have room for targeted discount
    const realizationGap = Math.max(0, 100 - avgReal);

    // Opportunity score (0–100)
    // Components: elasticity (positive), margin headroom, realization gap, total volume
    const elastScore = Math.min(40, Math.max(0, elasticity * 2));       // up to 40 pts
    const margScore  = Math.min(20, Math.max(0, marginHeadroom * 0.5)); // up to 20 pts
    const realScore  = Math.min(20, Math.max(0, realizationGap * 0.4)); // up to 20 pts
    const volScore   = Math.min(20, Math.max(0, Math.log10(avgVol + 1) * 6)); // up to 20 pts
    const score = Math.round(elastScore + margScore + realScore + volScore);

    // Recommendation
    let rec, recDetail;
    if (elasticity > 10 && marginHeadroom > 5) {
      rec = "High-Value Promo Target";
      recDetail = `Strong volume response to discounts with ${marginHeadroom.toFixed(1)}pp margin headroom — ideal for a targeted promotion.`;
    } else if (elasticity > 5) {
      rec = "Discount Opportunity";
      recDetail = `Volume responds positively to discounts. Consider a tactical discount to accelerate sales.`;
    } else if (realizationGap > 10 && avgMarg > 35) {
      rec = "Selective Discount Candidate";
      recDetail = `Currently paying near list price. A targeted discount could unlock volume without significant margin erosion.`;
    } else if (avgMarg < 20) {
      rec = "Margin Risk — Avoid Deep Discounts";
      recDetail = `Already low margin. Discounts likely to destroy value — focus on price recovery instead.`;
    } else {
      rec = "Monitor";
      recDetail = "Limited discount opportunity based on current data. Maintain pricing discipline.";
    }

    return {
      key: d.key, label: d.label, n,
      avgDisc: parseFloat(avgDisc.toFixed(1)),
      avgMarg: parseFloat(avgMarg.toFixed(1)),
      avgVol: parseFloat(avgVol.toFixed(1)),
      totalVol: parseFloat(d.totalVol.toFixed(0)),
      totalMarginCAD: parseFloat(d.totalMarginCAD.toFixed(0)),
      elasticity: parseFloat(elasticity.toFixed(2)),
      marginHeadroom: parseFloat(marginHeadroom.toFixed(1)),
      realizationGap: parseFloat(realizationGap.toFixed(1)),
      score,
      rec, recDetail,
      radarData: [
        { axis: "Elasticity",  value: Math.min(100, Math.max(0, elasticity * 3)) },
        { axis: "Margin Room", value: Math.min(100, marginHeadroom * 2) },
        { axis: "Real. Gap",   value: Math.min(100, realizationGap * 2) },
        { axis: "Volume",      value: Math.min(100, Math.log10(avgVol + 1) * 30) },
        { axis: "Data Points", value: Math.min(100, n * 5) },
      ]
    };
  }).sort((a, b) => b.score - a.score);
}

function scoreColor(score) {
  if (score >= 60) return "#059669";
  if (score >= 40) return NAVY;
  if (score >= 20) return "#d97706";
  return "#9ca3af";
}

function ScoreBadge({ score }) {
  return (
    <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm flex-shrink-0"
      style={{ background: scoreColor(score) }}>
      {score}
    </div>
  );
}

const TABS = [
  { key: "product", label: "By Product", groupKey: "product_name", labelKey: "product_name", icon: Package },
  { key: "customer", label: "By Customer", groupKey: "customer_name", labelKey: "customer_name", icon: Users },
  { key: "segment", label: "By Segment", groupKey: "customer_segment", labelKey: "customer_segment", icon: Users },
  { key: "family", label: "By Family", groupKey: "product_family", labelKey: "product_family", icon: Package },
];

const FAMILIES = ["All", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS = ["All", "A", "B", "C", "D"];

export default function DiscountOpportunities() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("product");
  const [familyFilter, setFamilyFilter] = useState("All");
  const [segmentFilter, setSegmentFilter] = useState("All");
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    base44.entities.RealizedSale.list("-sale_date", 2000).then(setSales).finally(() => setLoading(false));
  }, []);

  const scoped = useMemo(() => sales.filter(s => {
    const mF = familyFilter === "All" || s.product_family === familyFilter;
    const mS = segmentFilter === "All" || s.customer_segment === segmentFilter;
    return mF && mS;
  }), [sales, familyFilter, segmentFilter]);

  const currentTab = TABS.find(t => t.key === tab);
  const opps = useMemo(() =>
    computeOpportunities(scoped, currentTab.groupKey, currentTab.labelKey),
    [scoped, currentTab]);

  const topOpps = opps.slice(0, 5);
  const barData = opps.slice(0, 12).map(o => ({ name: o.label.length > 14 ? o.label.slice(0, 14) + "…" : o.label, score: o.score, elasticity: o.elasticity }));

  const recCounts = useMemo(() => {
    const map = {};
    opps.forEach(o => { map[o.rec] = (map[o.rec] || 0) + 1; });
    return map;
  }, [opps]);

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
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Discount & Promotion Opportunities</h1>
          <p className="text-sm text-gray-400 mt-0.5">Forward-looking opportunity identification · elasticity, headroom & realization analysis</p>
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
        </div>
      </div>



      {/* Summary chips */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(recCounts).map(([rec, count]) => (
          <div key={rec} className="flex items-center gap-1.5 px-3 py-1.5 bg-white rounded-full border border-gray-200 text-xs text-gray-600 shadow-sm">
            <span className="w-2 h-2 rounded-full" style={{ background: rec.includes("High-Value") ? "#059669" : rec.includes("Opportunity") ? NAVY : rec.includes("Selective") ? "#d97706" : rec.includes("Risk") ? MAGENTA : "#9ca3af" }} />
            <strong>{count}</strong> {rec}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex rounded-xl border border-gray-200 overflow-hidden bg-white w-fit">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => { setTab(key); setExpanded(null); }}
            className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-colors"
            style={tab === key ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
            <Icon className="w-3.5 h-3.5" />{label}
          </button>
        ))}
      </div>

      {/* Charts + Top opportunities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Score bar chart */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>Opportunity Scores — Top 12</h3>
          <p className="text-xs text-gray-400 mb-4">60+ = strong opportunity · 40–60 = moderate · below 40 = low</p>
          {loading ? <div className="h-52 bg-gray-50 rounded-lg animate-pulse" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} margin={{ top: 5, right: 10, bottom: 30, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" interval={0} />
                <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
                <Tooltip formatter={(v, n) => n === "score" ? `${v} / 100` : `${v} t / 1% disc`} />
                <ReferenceLine y={60} stroke="#059669" strokeDasharray="4 4"
                  label={{ value: "Strong", position: "right", fontSize: 9, fill: "#059669" }} />
                <ReferenceLine y={40} stroke="#d97706" strokeDasharray="4 4"
                  label={{ value: "Moderate", position: "right", fontSize: 9, fill: "#d97706" }} />
                <Bar dataKey="score" name="Opportunity Score" radius={[3, 3, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={scoreColor(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Radar of top pick */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-sm mb-1" style={{ color: NAVY }}>
            {topOpps[0] ? `Top Pick: ${topOpps[0].label}` : "Top Opportunity"}
          </h3>
          <p className="text-xs text-gray-400 mb-3">Signal breakdown</p>
          {topOpps[0] ? (
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={topOpps[0].radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                <PolarGrid />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 9 }} />
                <Radar name="Score" dataKey="value" stroke={NAVY} fill={NAVY} fillOpacity={0.2} />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-44 flex items-center justify-center text-gray-300 text-xs">
              {loading ? "Loading…" : "Not enough data"}
            </div>
          )}
        </div>
      </div>

      {/* Ranked opportunities list */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Ranked Opportunities</h3>
          <p className="text-xs text-gray-400 mt-0.5">{opps.length} opportunities identified · click to expand</p>
        </div>
        {loading ? (
          <div className="p-6 space-y-2">
            {Array(5).fill(0).map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />)}
          </div>
        ) : opps.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-xs">Not enough realized sales data to compute opportunities.</div>
        ) : (
          <div className="divide-y divide-gray-50">
            {opps.slice(0, 20).map((opp, idx) => (
              <div key={opp.key}>
                <button
                  className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 text-left transition-colors"
                  onClick={() => setExpanded(expanded === opp.key ? null : opp.key)}>
                  <span className="text-xs font-bold text-gray-300 w-5 flex-shrink-0">#{idx + 1}</span>
                  <ScoreBadge score={opp.score} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-800 truncate">{opp.label}</p>
                    <p className="text-xs text-gray-400 truncate">{opp.rec}</p>
                  </div>
                  <div className="hidden md:flex items-center gap-6 text-xs text-gray-400 flex-shrink-0">
                    <div className="text-center">
                      <p className="font-semibold text-gray-700">{opp.elasticity}</p>
                      <p>t / 1% disc</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-700">{opp.avgMarg}%</p>
                      <p>Avg margin</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-700">{opp.avgDisc}%</p>
                      <p>Avg discount</p>
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-gray-700">{opp.n}</p>
                      <p>Transactions</p>
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-gray-300 flex-shrink-0 transition-transform ${expanded === opp.key ? "rotate-90" : ""}`} />
                </button>

                {expanded === opp.key && (
                  <div className="px-5 pb-5 pt-2 bg-gray-50 border-t border-gray-100">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Recommendation card */}
                      <div className="md:col-span-2 bg-white rounded-xl border border-gray-100 p-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-lg flex-shrink-0" style={{ background: scoreColor(opp.score) + "18" }}>
                            <Lightbulb className="w-4 h-4" style={{ color: scoreColor(opp.score) }} />
                          </div>
                          <div>
                            <p className="font-semibold text-sm text-gray-800 mb-1">{opp.rec}</p>
                            <p className="text-xs text-gray-500 leading-relaxed">{opp.recDetail}</p>
                          </div>
                        </div>
                        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                          {[
                            ["Price Elasticity", `${opp.elasticity} t per 1% disc`, opp.elasticity > 5],
                            ["Margin Headroom", `${opp.marginHeadroom}pp above floor`, opp.marginHeadroom > 5],
                            ["Realization Gap", `${opp.realizationGap}pp below list`, opp.realizationGap > 5],
                            ["Avg Disc Applied", `${opp.avgDisc}%`, null],
                          ].map(([k, v, pos]) => (
                            <div key={k} className="bg-gray-50 rounded-lg p-2">
                              <p className="text-gray-400 mb-0.5">{k}</p>
                              <p className="font-semibold" style={{ color: pos === null ? NAVY : pos ? "#059669" : MAGENTA }}>{v}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Suggested action */}
                      <div className="bg-white rounded-xl border border-gray-100 p-4 flex flex-col gap-3">
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Suggested Action</p>
                        {opp.score >= 60 ? (
                          <>
                            <p className="text-xs text-gray-500">Run a <strong>targeted promotion</strong> at <strong>{Math.max(5, opp.avgDisc - 2).toFixed(0)}–{(opp.avgDisc + 3).toFixed(0)}% discount</strong> to unlock volume while staying within margin floor.</p>
                            <div className="flex items-center gap-2 text-xs font-semibold text-white px-3 py-2 rounded-lg w-fit" style={{ background: MAGENTA }}>
                              <Star className="w-3.5 h-3.5" /> Create Promotion
                            </div>
                          </>
                        ) : opp.score >= 40 ? (
                          <p className="text-xs text-gray-500">A <strong>selective tactical discount</strong> of {Math.max(3, opp.avgDisc - 3).toFixed(0)}–{opp.avgDisc.toFixed(0)}% may improve volume. Monitor margin closely.</p>
                        ) : (
                          <p className="text-xs text-gray-500">Low opportunity signal. <strong>Maintain pricing discipline</strong> and focus on margin recovery rather than discounting.</p>
                        )}
                        <div className="mt-auto text-xs text-gray-400">
                          <p>Total volume: <strong>{(opp.totalVol / 1000).toFixed(1)}Kt</strong></p>
                          <p>Total margin: <strong>CAD {(opp.totalMarginCAD / 1000).toFixed(0)}K</strong></p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}