import { useState, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from "recharts";
import { TrendingDown } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const TEAL = "#0a7ea4";
const LIME_DARK = "#6b7a00";

// Profiles aligned with PriceRecord cost build-up fields
const WATERFALL_PROFILES = {
  "Ridgewood Farms": {
    family: "Beef Cattle", segment: "A",
    base_cost: 380,
    freight_cost: 22,
    commission_cost: 14,
    discount_cost: 18,
    other_surcharges: 5,
    target_margin_cad: 85,
    net_price: 560,
    list_price: 646,
  },
  "Ontario Dairy Group": {
    family: "Dairy Cattle", segment: "B",
    base_cost: 410,
    freight_cost: 18,
    commission_cost: 16,
    discount_cost: 22,
    other_surcharges: 8,
    target_margin_cad: 95,
    net_price: 612,
    list_price: 684,
  },
  "BC Aquatech": {
    family: "Aquaculture", segment: "A",
    base_cost: 720,
    freight_cost: 35,
    commission_cost: 28,
    discount_cost: 40,
    other_surcharges: 12,
    target_margin_cad: 180,
    net_price: 1060,
    list_price: 1104,
  },
  "Québec Porc Inc": {
    family: "Swine", segment: "B",
    base_cost: 340,
    freight_cost: 20,
    commission_cost: 12,
    discount_cost: 15,
    other_surcharges: 6,
    target_margin_cad: 75,
    net_price: 510,
    list_price: 595,
  },
  "Sunrise Livestock": {
    family: "Poultry", segment: "D",
    base_cost: 310,
    freight_cost: 16,
    commission_cost: 10,
    discount_cost: 20,
    other_surcharges: 4,
    target_margin_cad: 60,
    net_price: 450,
    list_price: 504,
  },
  "Western Grain Partners": {
    family: "Minerals & Supplements", segment: "C",
    base_cost: 1100,
    freight_cost: 45,
    commission_cost: 38,
    discount_cost: 60,
    other_surcharges: 18,
    target_margin_cad: 280,
    net_price: 1580,
    list_price: 1656,
  },
  "Maritime Feeds Ltd": {
    family: "Poultry", segment: "C",
    base_cost: 295,
    freight_cost: 28,
    commission_cost: 11,
    discount_cost: 25,
    other_surcharges: 7,
    target_margin_cad: 58,
    net_price: 435,
    list_price: 512,
  },
};

const CUSTOMERS = Object.keys(WATERFALL_PROFILES);

function buildWaterfall(d) {
  const totalCost = d.base_cost + d.freight_cost + d.commission_cost + d.discount_cost + d.other_surcharges;
  const floorBaseline = totalCost + d.target_margin_cad;
  const additionalMarkup = d.net_price - floorBaseline;
  const invoiceSpread = d.list_price - d.net_price;
  const margin_cad = d.net_price - totalCost;
  const margin_pct = ((margin_cad / d.net_price) * 100).toFixed(1);

  const steps = [
    { name: "RMMC",          value: d.base_cost,         cumulative: d.base_cost,                                                                                 type: "rmmc" },
    { name: "Freight",       value: d.freight_cost,      cumulative: d.base_cost + d.freight_cost,                                                                type: "cost" },
    { name: "Commission",    value: d.commission_cost,   cumulative: d.base_cost + d.freight_cost + d.commission_cost,                                            type: "cost" },
    { name: "Disc. Reserve", value: d.discount_cost,     cumulative: d.base_cost + d.freight_cost + d.commission_cost + d.discount_cost,                         type: "cost" },
    { name: "Other Costs",   value: d.other_surcharges,  cumulative: totalCost,                                                                                   type: "cost" },
    { name: "Total Cost",    value: totalCost,            cumulative: totalCost,                                                                                   type: "subtotal" },
    { name: "Target Margin", value: d.target_margin_cad, cumulative: floorBaseline,                                                                               type: "margin" },
    { name: "Add. Mark-up",  value: additionalMarkup,    cumulative: d.net_price,                                                                                 type: additionalMarkup >= 0 ? "markup" : "negative" },
    { name: "Net Price",     value: d.net_price,          cumulative: d.net_price,                                                                                 type: "subtotal" },
    { name: "Inv. Spread",   value: invoiceSpread,        cumulative: d.list_price,                                                                                type: "list_spread" },
    { name: "List Price",    value: d.list_price,         cumulative: d.list_price,                                                                                type: "result" },
  ];

  return { steps, totalCost, floorBaseline, additionalMarkup, invoiceSpread, margin_cad, margin_pct: parseFloat(margin_pct) };
}

const ALL_SUMMARY = Object.entries(WATERFALL_PROFILES).map(([name, d]) => {
  const wf = buildWaterfall(d);
  return {
    name, fullName: name,
    family: d.family, segment: d.segment,
    list_price: d.list_price,
    net_price: d.net_price,
    totalCost: wf.totalCost,
    margin_cad: wf.margin_cad,
    margin_pct: wf.margin_pct,
    discount_to_list: d.list_price - d.net_price,
    discount_pct: parseFloat((((d.list_price - d.net_price) / d.list_price) * 100).toFixed(1)),
  };
});

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload.find(p => p.dataKey === "bar")?.payload;
  if (!d) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-3 shadow-xl text-xs min-w-36">
      <p className="font-bold text-gray-800 mb-1.5">{label}</p>
      {d.type !== "subtotal" && d.type !== "result" && (
        <p className="text-gray-600">Increment: <strong>CAD {Math.abs(d.value).toFixed(0)}/t</strong></p>
      )}
      <p className="text-gray-400 mt-0.5">Level: <strong>CAD {d.cumulative?.toFixed(0)}/t</strong></p>
    </div>
  );
};

function getBarColor(type) {
  if (type === "rmmc")        return NAVY;
  if (type === "cost")        return TEAL;
  if (type === "subtotal")    return "#94a3b8";
  if (type === "margin")      return "#059669";
  if (type === "markup")      return LIME_DARK;
  if (type === "negative")    return MAGENTA;
  if (type === "list_spread") return "#cbd5e1";
  if (type === "result")      return "#475569";
  return "#e5e7eb";
}

export default function PriceWaterfall() {
  const [selectedCustomer, setSelectedCustomer] = useState("Ridgewood Farms");

  const profile = WATERFALL_PROFILES[selectedCustomer];
  const { steps, totalCost, margin_cad, margin_pct, invoiceSpread, additionalMarkup } = useMemo(() => buildWaterfall(profile), [profile]);

  const chartData = steps
    .filter(s => s.type !== "subtotal")
    .map((s, i, arr) => {
      if (s.type === "result") return { ...s, bar: s.value, invisible: 0 };
      const prevCumulative = i === 0 ? 0 : arr[i - 1]?.cumulative || 0;
      const increment = Math.abs(s.value);
      const base = s.value >= 0 ? prevCumulative : s.cumulative;
      return { ...s, bar: increment, invisible: base };
    });

  const discountPct = (((profile.list_price - profile.net_price) / profile.list_price) * 100).toFixed(1);

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Analytics</span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Price Waterfall</h1>
        <p className="text-sm text-gray-400 mt-0.5">Cost build-up to net price · RMMC → additional costs → margin → list price</p>
      </div>

      {/* Customer selector */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-4 flex-wrap">
        <label className="text-xs font-semibold text-gray-500">Customer:</label>
        <div className="flex flex-wrap gap-2">
          {CUSTOMERS.map(c => (
            <button key={c} onClick={() => setSelectedCustomer(c)}
              className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors border"
              style={selectedCustomer === c ? { background: NAVY, color: "#fff", borderColor: NAVY } : { background: "#f9fafb", color: "#6b7280", borderColor: "#e5e7eb" }}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "RMMC (Base Cost)", value: `CAD ${profile.base_cost}/t`, sub: profile.family, color: NAVY },
          { label: "Total Cost",       value: `CAD ${totalCost.toFixed(0)}/t`, sub: "incl. freight, commission, other", color: TEAL },
          { label: "Net Price",        value: `CAD ${profile.net_price}/t`, sub: `Margin: ${margin_pct}%`, color: "#059669" },
          { label: "List Price",       value: `CAD ${profile.list_price}/t`, sub: `Discount to net: ${discountPct}%`, color: "#475569" },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-gray-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Waterfall Chart */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
        <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>
          {selectedCustomer} — Cost Build-up to List Price
        </h3>
        <p className="text-xs text-gray-400 mb-5">CAD per tonne · ascending from RMMC through costs and margin to final list price</p>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} margin={{ top: 5, right: 10, bottom: 30, left: 10 }} barCategoryGap="18%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 9 }} angle={-20} textAnchor="end" height={55} />
            <YAxis tick={{ fontSize: 10 }} unit="$" domain={[0, profile.list_price + 80]} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="invisible" stackId="a" fill="transparent" />
            <Bar dataKey="bar" stackId="a" radius={[3, 3, 0, 0]}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={getBarColor(entry.type)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        <div className="flex flex-wrap gap-4 mt-3 text-xs">
          {[
            { color: NAVY,       label: "RMMC (Base Cost)" },
            { color: TEAL,       label: "Additional Costs" },
            { color: "#059669",  label: "Target Margin" },
            { color: LIME_DARK,  label: "Additional Mark-up" },
            { color: "#cbd5e1",  label: "Invoice Spread (to List)" },
            { color: "#475569",  label: "List Price" },
          ].map(({ color, label }) => (
            <span key={label} className="flex items-center gap-1.5 text-gray-500">
              <span className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Decomposition Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50">
          <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Price Build-up Decomposition</h3>
          <p className="text-xs text-gray-400 mt-0.5">{selectedCustomer} · {profile.family} · Segment {profile.segment}</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50">
              {["Step", "CAD/tonne", "% of Net Price", "Running Total", "Category"].map(h => (
                <th key={h} className="px-5 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {steps.map((s, i) => {
              const isSubtotal = s.type === "subtotal" || s.type === "result";
              const catLabel = {
                rmmc: "RMMC", cost: "Additional Cost", subtotal: "Subtotal",
                margin: "Target Margin", markup: "Mark-up", negative: "Reduction",
                list_spread: "Invoice Spread", result: "List Price"
              }[s.type] || s.type;
              const catColor = {
                rmmc: "bg-blue-100 text-blue-700", cost: "bg-teal-50 text-teal-700",
                subtotal: "bg-gray-100 text-gray-600", margin: "bg-emerald-50 text-emerald-700",
                markup: "bg-lime-50 text-lime-700", negative: "bg-red-50 text-red-600",
                list_spread: "bg-slate-100 text-slate-600", result: "bg-slate-200 text-slate-700"
              }[s.type] || "bg-gray-100 text-gray-500";
              return (
                <tr key={i} className={`border-t border-gray-50 ${isSubtotal ? "bg-gray-50 font-semibold" : ""}`}>
                  <td className="px-5 py-2.5 text-gray-800">{s.name}</td>
                  <td className="px-5 py-2.5 font-semibold" style={{ color: s.type === "negative" ? MAGENTA : isSubtotal ? NAVY : "#374151" }}>
                    {isSubtotal ? `CAD ${s.value.toFixed(0)}` : `+CAD ${Math.abs(s.value).toFixed(0)}`}
                  </td>
                  <td className="px-5 py-2.5 text-gray-500">{((Math.abs(s.value) / profile.net_price) * 100).toFixed(1)}%</td>
                  <td className="px-5 py-2.5 text-gray-500 font-mono text-xs">CAD {s.cumulative.toFixed(0)}</td>
                  <td className="px-5 py-2.5">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${catColor}`}>{catLabel}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* All Customers Summary */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50 flex items-center gap-2">
          <TrendingDown className="w-4 h-4" style={{ color: MAGENTA }} />
          <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Price Build-up Summary — All Customers</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                {["Customer", "Family", "Segment", "Total Cost", "Net Price", "Margin CAD", "Margin %", "Disc. to List"].map(h => (
                  <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_SUMMARY.map((row, i) => (
                <tr key={i}
                  className={`border-t border-gray-50 hover:bg-gray-50 cursor-pointer ${selectedCustomer === row.fullName ? "bg-blue-50/60" : ""}`}
                  onClick={() => setSelectedCustomer(row.fullName)}>
                  <td className="px-4 py-2.5 font-medium text-gray-800">{row.name}</td>
                  <td className="px-4 py-2.5 text-xs text-gray-500">{row.family}</td>
                  <td className="px-4 py-2.5 text-xs text-gray-500">{row.segment}</td>
                  <td className="px-4 py-2.5 text-gray-600">CAD {row.totalCost.toFixed(0)}</td>
                  <td className="px-4 py-2.5 font-medium" style={{ color: NAVY }}>CAD {row.net_price}</td>
                  <td className="px-4 py-2.5 font-semibold text-emerald-600">CAD {row.margin_cad.toFixed(0)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`font-semibold ${row.margin_pct >= 20 ? "text-emerald-600" : row.margin_pct >= 14 ? "text-teal-600" : "text-red-500"}`}>
                      {row.margin_pct}%
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500">CAD {row.discount_to_list.toFixed(0)} ({row.discount_pct}%)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}