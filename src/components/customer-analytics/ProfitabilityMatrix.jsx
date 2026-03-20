import { useMemo } from "react";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell
} from "recharts";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const EMERALD = "#059669";
const AMBER = "#d97706";

const SEG_COLORS = { A: NAVY, B: "#0369a1", C: "#0891b2", D: MAGENTA };

function getSegColor(seg) { return SEG_COLORS[seg] || "#6b7280"; }

const CustomDot = (props) => {
  const { cx, cy, payload } = props;
  const r = Math.max(6, Math.min(22, Math.sqrt(payload.volume || 0) / 8));
  return (
    <circle cx={cx} cy={cy} r={r} fill={getSegColor(payload.segment)}
      fillOpacity={0.75} stroke={getSegColor(payload.segment)} strokeWidth={1.5} />
  );
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1">
      <p className="font-bold text-gray-800">{d.name}</p>
      <p className="text-gray-500">Segment <span className="font-semibold" style={{ color: getSegColor(d.segment) }}>{d.segment}</span></p>
      <p className="text-gray-500">Avg Net Price: <span className="font-semibold text-gray-800">${d.x?.toFixed(0)}/t</span></p>
      <p className="text-gray-500">Avg Margin: <span className="font-semibold text-gray-800">{d.y?.toFixed(1)}%</span></p>
      <p className="text-gray-500">Volume: <span className="font-semibold text-gray-800">{d.volume?.toLocaleString()} t</span></p>
    </div>
  );
};

export default function ProfitabilityMatrix({ sales }) {
  const data = useMemo(() => {
    const byCustomer = {};
    sales.forEach(r => {
      const k = r.customer_name || "Unknown";
      if (!byCustomer[k]) byCustomer[k] = {
        name: k, segment: r.customer_segment || "C",
        prices: [], margins: [], volumes: []
      };
      if (r.realized_net_price != null) byCustomer[k].prices.push(r.realized_net_price);
      if (r.realized_margin_pct != null) byCustomer[k].margins.push(r.realized_margin_pct);
      if (r.volume_tonnes != null) byCustomer[k].volumes.push(r.volume_tonnes);
    });
    return Object.values(byCustomer)
      .filter(c => c.prices.length > 0)
      .map(c => ({
        name: c.name,
        segment: c.segment,
        x: c.prices.reduce((a, b) => a + b, 0) / c.prices.length,
        y: c.margins.length ? c.margins.reduce((a, b) => a + b, 0) / c.margins.length : 0,
        volume: c.volumes.reduce((a, b) => a + b, 0),
      }));
  }, [sales]);

  const avgMargin = data.length ? data.reduce((s, d) => s + d.y, 0) / data.length : 30;
  const avgPrice  = data.length ? data.reduce((s, d) => s + d.x, 0) / data.length : 500;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
      <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Customer Profitability Matrix</h3>
      <p className="text-xs text-gray-400 mb-1">Avg net price vs avg margin % — bubble size = volume</p>
      <div className="flex gap-3 mb-3 flex-wrap">
        {Object.entries(SEG_COLORS).map(([seg, col]) => (
          <span key={seg} className="flex items-center gap-1 text-xs text-gray-500">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: col }} />
            Seg {seg}
          </span>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="x" type="number" name="Net Price" tick={{ fontSize: 10 }} label={{ value: "Avg Net Price ($/t)", position: "insideBottom", offset: -10, fontSize: 9, fill: "#9ca3af" }} domain={["auto", "auto"]} />
          <YAxis dataKey="y" type="number" name="Margin %" tick={{ fontSize: 10 }} unit="%" domain={["auto", "auto"]} label={{ value: "Margin %", angle: -90, position: "insideLeft", offset: 10, fontSize: 9, fill: "#9ca3af" }} />
          <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3" }} />
          <ReferenceLine y={avgMargin} stroke={EMERALD} strokeDasharray="4 3" label={{ value: "Avg margin", fontSize: 8, fill: EMERALD, position: "right" }} />
          <ReferenceLine x={avgPrice} stroke={AMBER} strokeDasharray="4 3" label={{ value: "Avg price", fontSize: 8, fill: AMBER, position: "top" }} />
          <Scatter data={data} shape={<CustomDot />} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}