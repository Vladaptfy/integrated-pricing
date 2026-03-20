import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell, Legend
} from "recharts";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const EMERALD = "#059669";
const AMBER = "#d97706";

const MARGIN_TARGETS = { A: 33, B: 28, C: 26, D: 24 };
const SEG_COLORS = { A: NAVY, B: "#0369a1", C: "#0891b2", D: MAGENTA };

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-40">
      <p className="font-bold text-gray-700 mb-1">Segment {label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-gray-500">{p.name}</span>
          </span>
          <span className="font-bold text-gray-800">{p.value?.toFixed(1)}%</span>
        </div>
      ))}
      {payload[0] && (
        <div className="pt-1 border-t border-gray-100 text-gray-400">
          Target: {MARGIN_TARGETS[label]}% · Leakage: {Math.max(0, MARGIN_TARGETS[label] - (payload.find(p => p.dataKey === "margin")?.value || 0)).toFixed(1)}pp
        </div>
      )}
    </div>
  );
};

export default function MarginLeakageChart({ sales }) {
  const data = useMemo(() => {
    const bySeg = {};
    sales.forEach(r => {
      const s = r.customer_segment || "C";
      if (!bySeg[s]) bySeg[s] = { margins: [], discounts: [], realizationPcts: [] };
      if (r.realized_margin_pct != null) bySeg[s].margins.push(r.realized_margin_pct);
      if (r.discount_applied_pct != null) bySeg[s].discounts.push(r.discount_applied_pct);
      if (r.price_realization_pct != null) bySeg[s].realizationPcts.push(r.price_realization_pct);
    });
    return ["A", "B", "C", "D"].map(seg => ({
      segment: seg,
      margin: mean(bySeg[seg]?.margins || []),
      discount: mean(bySeg[seg]?.discounts || []),
      target: MARGIN_TARGETS[seg],
      realization: mean(bySeg[seg]?.realizationPcts || []),
      leakage: Math.max(0, MARGIN_TARGETS[seg] - (mean(bySeg[seg]?.margins || []) || 0)),
    }));
  }, [sales]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Margin vs Target */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Margin vs Target by Segment</h3>
        <p className="text-xs text-gray-400 mb-4">Realized margin % against segment target · leakage highlighted</p>
        <ResponsiveContainer width="100%" height={210}>
          <BarChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="segment" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} unit="%" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="margin" name="Realized Margin %" radius={[3,3,0,0]}>
              {data.map(d => (
                <Cell key={d.segment} fill={d.leakage > 2 ? AMBER : EMERALD} />
              ))}
            </Bar>
            <Bar dataKey="target" name="Target %" fill={`${NAVY}30`} radius={[3,3,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Leakage + Discount */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Discount Depth & Margin Leakage</h3>
        <p className="text-xs text-gray-400 mb-4">Avg discount applied vs margin shortfall from target</p>
        <ResponsiveContainer width="100%" height={210}>
          <BarChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="segment" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} unit="%" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="discount" name="Avg Discount %" fill={MAGENTA} radius={[3,3,0,0]} opacity={0.85} />
            <Bar dataKey="leakage"  name="Margin Leakage (pp)" fill={AMBER} radius={[3,3,0,0]} opacity={0.85} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}