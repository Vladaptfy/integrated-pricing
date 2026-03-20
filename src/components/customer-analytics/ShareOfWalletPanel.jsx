import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend
} from "recharts";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const EMERALD = "#059669";
const AMBER = "#d97706";

const SEG_COLORS = { A: NAVY, B: "#0369a1", C: "#0891b2", D: MAGENTA };
const REGION_PALETTE = [NAVY, MAGENTA, EMERALD, AMBER, "#7c3aed", "#0891b2", "#dc2626", LIME];

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1">
      <p className="font-bold text-gray-700 mb-1">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
            <span className="text-gray-500">{p.name}</span>
          </span>
          <span className="font-bold">{typeof p.value === "number" ? p.value.toFixed(1) : p.value}</span>
        </div>
      ))}
    </div>
  );
};

const PieTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-bold text-gray-700">{d.name}</p>
      <p className="text-gray-500">Revenue: <span className="font-bold">${(d.value / 1000).toFixed(0)}K</span></p>
      <p className="text-gray-500">Share: <span className="font-bold">{d.payload.pct?.toFixed(1)}%</span></p>
    </div>
  );
};

export default function ShareOfWalletPanel({ sales }) {
  const { bySegment, byRegion, realization } = useMemo(() => {
    const bySeg = {}, byReg = {};
    let totalRev = 0;

    sales.forEach(r => {
      const rev = (r.realized_net_price || 0) * (r.volume_tonnes || 0);
      const seg = r.customer_segment || "C";
      const reg = r.region || "Unknown";
      if (!bySeg[seg]) bySeg[seg] = { revenue: 0, volume: 0, realizationPcts: [] };
      if (!byReg[reg]) byReg[reg] = { revenue: 0, volume: 0 };
      bySeg[seg].revenue += rev;
      bySeg[seg].volume += r.volume_tonnes || 0;
      byReg[reg].revenue += rev;
      byReg[reg].volume += r.volume_tonnes || 0;
      if (r.price_realization_pct != null) bySeg[seg].realizationPcts.push(r.price_realization_pct);
      totalRev += rev;
    });

    const bySegment = ["A", "B", "C", "D"].map(seg => ({
      segment: `Seg ${seg}`,
      revenue: bySeg[seg]?.revenue || 0,
      volume: bySeg[seg]?.volume || 0,
      pct: totalRev > 0 ? ((bySeg[seg]?.revenue || 0) / totalRev * 100) : 0,
    }));

    const byRegion = Object.entries(byReg)
      .map(([reg, d]) => ({
        name: reg,
        revenue: d.revenue,
        volume: d.volume,
        pct: totalRev > 0 ? (d.revenue / totalRev * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const realization = ["A", "B", "C", "D"].map(seg => ({
      segment: seg,
      realization: mean(bySeg[seg]?.realizationPcts || []),
    }));

    return { bySegment, byRegion, realization };
  }, [sales]);

  const total = bySegment.reduce((s, d) => s + d.revenue, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Revenue share pie */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Revenue Share by Segment</h3>
          <p className="text-xs text-gray-400 mb-3">Share of total portfolio revenue · CAD</p>
          <div className="flex items-center gap-4">
            <ResponsiveContainer width={160} height={160}>
              <PieChart>
                <Pie data={bySegment} dataKey="revenue" nameKey="segment" cx="50%" cy="50%" innerRadius={45} outerRadius={72} paddingAngle={3}>
                  {bySegment.map((d, i) => (
                    <Cell key={i} fill={SEG_COLORS[d.segment.replace("Seg ", "")] || "#6b7280"} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 flex-1">
              {bySegment.map(d => (
                <div key={d.segment} className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: SEG_COLORS[d.segment.replace("Seg ", "")] }} />
                  <span className="text-xs text-gray-600 flex-1">{d.segment}</span>
                  <span className="text-xs font-bold text-gray-800">{d.pct.toFixed(1)}%</span>
                  <span className="text-xs text-gray-400">${(d.revenue / 1000).toFixed(0)}K</span>
                </div>
              ))}
              <div className="pt-1 border-t border-gray-100 text-xs text-gray-400 flex justify-between">
                <span>Total</span>
                <span className="font-bold text-gray-700">${(total / 1000).toFixed(0)}K</span>
              </div>
            </div>
          </div>
        </div>

        {/* Price realization by segment */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Price Realization by Segment</h3>
          <p className="text-xs text-gray-400 mb-3">Realized net price as % of list · target ≥ 90%</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={realization} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="segment" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} unit="%" domain={[60, 105]} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="realization" name="Realization %" radius={[3,3,0,0]}>
                {realization.map(d => (
                  <Cell key={d.segment} fill={(d.realization || 0) >= 90 ? EMERALD : AMBER} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex gap-3 text-xs">
            <span className="flex items-center gap-1 text-emerald-600"><span className="w-2 h-2 rounded-full bg-emerald-500" />≥90% target</span>
            <span className="flex items-center gap-1 text-amber-600"><span className="w-2 h-2 rounded-full bg-amber-500" />Below target</span>
          </div>
        </div>
      </div>

      {/* Revenue by region */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Revenue Distribution by Region</h3>
        <p className="text-xs text-gray-400 mb-3">Geographic share of wallet — total portfolio revenue</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={byRegion} margin={{ top: 5, right: 10, bottom: 0, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-10} textAnchor="end" height={36} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="revenue" name="Revenue (CAD)" radius={[3,3,0,0]}>
              {byRegion.map((d, i) => (
                <Cell key={i} fill={REGION_PALETTE[i % REGION_PALETTE.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}