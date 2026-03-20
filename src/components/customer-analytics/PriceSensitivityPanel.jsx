import { useMemo } from "react";
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell
} from "recharts";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const EMERALD = "#059669";
const AMBER = "#d97706";
const SEG_COLORS = { A: NAVY, B: "#0369a1", C: "#0891b2", D: MAGENTA };

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

function sensitivityLabel(vol, discount) {
  if (discount > 10 && vol > 500)  return { label: "High Sensitivity", color: MAGENTA, icon: TrendingDown };
  if (discount > 7)                return { label: "Moderate", color: AMBER, icon: Minus };
  return { label: "Low Sensitivity", color: EMERALD, icon: TrendingUp };
}

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs space-y-1 min-w-40">
      <p className="font-bold text-gray-800">{d.name}</p>
      <p className="text-gray-500">Segment: <span className="font-semibold" style={{ color: SEG_COLORS[d.segment] }}>{d.segment}</span></p>
      <p className="text-gray-500">Avg Discount: <span className="font-bold">{d.x?.toFixed(1)}%</span></p>
      <p className="text-gray-500">Volume: <span className="font-bold">{d.y?.toLocaleString()} t</span></p>
    </div>
  );
};

export default function PriceSensitivityPanel({ sales }) {
  const { scatter, table } = useMemo(() => {
    const byCustomer = {};
    sales.forEach(r => {
      const k = r.customer_name || "Unknown";
      if (!byCustomer[k]) byCustomer[k] = {
        name: k, segment: r.customer_segment || "C",
        discounts: [], volumes: [], prices: []
      };
      if (r.discount_applied_pct != null) byCustomer[k].discounts.push(r.discount_applied_pct);
      if (r.volume_tonnes != null) byCustomer[k].volumes.push(r.volume_tonnes);
      if (r.realized_net_price != null) byCustomer[k].prices.push(r.realized_net_price);
    });

    const customers = Object.values(byCustomer).filter(c => c.discounts.length > 0);
    const scatter = customers.map(c => ({
      name: c.name,
      segment: c.segment,
      x: mean(c.discounts),
      y: c.volumes.reduce((a, b) => a + b, 0),
    }));

    const table = customers
      .map(c => ({
        name: c.name,
        segment: c.segment,
        avgDiscount: mean(c.discounts),
        totalVolume: c.volumes.reduce((a, b) => a + b, 0),
        avgPrice: mean(c.prices),
        txns: c.discounts.length,
      }))
      .sort((a, b) => (b.avgDiscount || 0) - (a.avgDiscount || 0))
      .slice(0, 10);

    return { scatter, table };
  }, [sales]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Scatter */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Discount vs Volume — Price Sensitivity</h3>
        <p className="text-xs text-gray-400 mb-3">High discount + high volume = high price sensitivity risk</p>
        <ResponsiveContainer width="100%" height={250}>
          <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="x" type="number" name="Avg Discount %" tick={{ fontSize: 10 }} unit="%" label={{ value: "Avg Discount %", position: "insideBottom", offset: -10, fontSize: 9, fill: "#9ca3af" }} />
            <YAxis dataKey="y" type="number" name="Volume" tick={{ fontSize: 10 }} label={{ value: "Volume (t)", angle: -90, position: "insideLeft", offset: 10, fontSize: 9, fill: "#9ca3af" }} />
            <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: "3 3" }} />
            <ReferenceLine x={8} stroke={AMBER} strokeDasharray="4 3" label={{ value: "High risk threshold", fontSize: 8, fill: AMBER }} />
            <Scatter data={scatter}>
              {scatter.map((d, i) => (
                <Cell key={i} fill={SEG_COLORS[d.segment] || "#6b7280"} fillOpacity={0.7} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* Top discount customers table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Top 10 Highest-Discount Customers</h3>
        <p className="text-xs text-gray-400 mb-3">Ranked by avg discount applied — sensitivity flags</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left pb-2 text-gray-400 font-medium">Customer</th>
                <th className="text-right pb-2 text-gray-400 font-medium">Seg</th>
                <th className="text-right pb-2 text-gray-400 font-medium">Disc %</th>
                <th className="text-right pb-2 text-gray-400 font-medium">Volume</th>
                <th className="text-right pb-2 text-gray-400 font-medium">Signal</th>
              </tr>
            </thead>
            <tbody>
              {table.map((c, i) => {
                const sig = sensitivityLabel(c.totalVolume, c.avgDiscount);
                const Icon = sig.icon;
                return (
                  <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-1.5 font-medium text-gray-700 truncate max-w-28">{c.name}</td>
                    <td className="py-1.5 text-right">
                      <span className="px-1.5 py-0.5 rounded text-white font-bold text-xs" style={{ background: SEG_COLORS[c.segment] }}>{c.segment}</span>
                    </td>
                    <td className="py-1.5 text-right font-semibold" style={{ color: c.avgDiscount > 10 ? MAGENTA : c.avgDiscount > 7 ? AMBER : EMERALD }}>
                      {c.avgDiscount?.toFixed(1)}%
                    </td>
                    <td className="py-1.5 text-right text-gray-500">{c.totalVolume?.toLocaleString()} t</td>
                    <td className="py-1.5 text-right">
                      <span className="flex items-center justify-end gap-0.5 font-semibold" style={{ color: sig.color }}>
                        <Icon className="w-3 h-3" />{sig.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {table.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-gray-400">No data</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}