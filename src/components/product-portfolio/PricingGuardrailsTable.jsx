import { useState } from "react";
import { AlertTriangle, CheckCircle2, XCircle, ChevronUp, ChevronDown } from "lucide-react";

const NAVY   = "#104a85";
const MAGENTA= "#c70d6d";
const LIME   = "#becd34";
const EMERALD= "#059669";
const AMBER  = "#d97706";

const CLASS_STYLE = {
  "Commodity":        { bg: "#f0f4fa", text: "#104a85", dot: NAVY },
  "Specialty":        { bg: "#fdf0f6", text: "#c70d6d", dot: MAGENTA },
  "Premium Specialty":{ bg: "#f8fae8", text: "#7a8520", dot: LIME },
};

function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null; }

function StatusFlag({ status }) {
  if (status === "ok")   return <span className="flex items-center gap-1 text-emerald-600 text-xs font-semibold"><CheckCircle2 className="w-3.5 h-3.5" />On Track</span>;
  if (status === "warn") return <span className="flex items-center gap-1 text-amber-500 text-xs font-semibold"><AlertTriangle className="w-3.5 h-3.5" />Below Target</span>;
  if (status === "breach")return <span className="flex items-center gap-1 text-red-500 text-xs font-semibold"><XCircle className="w-3.5 h-3.5" />Guardrail Breach</span>;
  return <span className="text-xs text-gray-400">No data</span>;
}

export default function PricingGuardrailsTable({ products, realizedSales }) {
  const [sortKey, setSortKey] = useState("classification");
  const [sortDir, setSortDir] = useState("asc");
  const [filter, setFilter]   = useState("all");

  const realized = {};
  realizedSales.forEach(r => {
    if (!realized[r.product_name]) realized[r.product_name] = [];
    if (r.realized_margin_pct != null) realized[r.product_name].push(r.realized_margin_pct);
  });

  const rows = products.map(p => {
    const avgR = mean(realized[p.name] || []);
    let status = "nodata";
    if (avgR != null) {
      if (p.min_margin_pct != null && avgR < p.min_margin_pct) status = "breach";
      else if (p.target_margin_pct != null && avgR < p.target_margin_pct) status = "warn";
      else status = "ok";
    }
    const priceGap = p.list_price != null && p.floor_price != null
      ? ((p.list_price - p.floor_price) / p.list_price * 100).toFixed(1)
      : null;
    return { ...p, realizedMargin: avgR, status, priceGap };
  });

  const filtered = filter === "all" ? rows
    : filter === "issues" ? rows.filter(r => r.status === "breach" || r.status === "warn")
    : rows.filter(r => r.classification === filter);

  const sorted = [...filtered].sort((a, b) => {
    const av = a[sortKey] ?? "";
    const bv = b[sortKey] ?? "";
    const cmp = typeof av === "number" ? av - bv : String(av).localeCompare(String(bv));
    return sortDir === "asc" ? cmp : -cmp;
  });

  const toggleSort = (key) => {
    if (sortKey === key) setDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  };
  const setDir = (fn) => setSortDir(prev => fn(prev));

  const SortIcon = ({ k }) => sortKey === k
    ? (sortDir === "asc" ? <ChevronUp className="w-3 h-3 inline" /> : <ChevronDown className="w-3 h-3 inline" />)
    : null;

  const issueCount = rows.filter(r => r.status === "breach" || r.status === "warn").length;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-semibold text-sm" style={{ color: NAVY }}>Pricing Guardrails — Product Register</h3>
          <p className="text-xs text-gray-400 mt-0.5">Floor price, margin targets & realized performance per product</p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {[
            { key: "all",      label: `All (${rows.length})` },
            { key: "issues",   label: `Issues (${issueCount})` },
            { key: "Commodity",label: "Commodity" },
            { key: "Specialty",label: "Specialty" },
            { key: "Premium Specialty", label: "Premium" },
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className="px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
              style={filter === f.key
                ? { background: NAVY, color: "#fff" }
                : { background: "#f3f4f6", color: "#6b7280" }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {[
                { key: "name",           label: "Product" },
                { key: "classification", label: "Class" },
                { key: "list_price",     label: "List Price" },
                { key: "floor_price",    label: "Floor Price" },
                { key: "priceGap",       label: "Price Flex %" },
                { key: "target_margin_pct", label: "Target Margin" },
                { key: "min_margin_pct", label: "Min Margin" },
                { key: "realizedMargin", label: "Realized Margin" },
                { key: "max_discount_pct", label: "Max Disc %" },
                { key: "status",         label: "Status" },
              ].map(col => (
                <th key={col.key}
                  className="px-4 py-3 text-left font-semibold text-gray-400 cursor-pointer select-none hover:text-gray-600"
                  onClick={() => toggleSort(col.key)}>
                  {col.label} <SortIcon k={col.key} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((p, i) => {
              const cls = CLASS_STYLE[p.classification] || CLASS_STYLE["Commodity"];
              const underRealized = p.realizedMargin != null && p.target_margin_pct != null && p.realizedMargin < p.target_margin_pct;
              return (
                <tr key={p.id || i} className="border-t border-gray-50 hover:bg-gray-50/60 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800 max-w-44">
                    <div className="truncate">{p.name}</div>
                    <div className="text-gray-400 font-normal">{p.code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: cls.bg, color: cls.text }}>
                      {p.classification}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700 font-medium">${p.list_price?.toFixed(0) ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500">${p.floor_price?.toFixed(0) ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-500">{p.priceGap != null ? `${p.priceGap}%` : "—"}</td>
                  <td className="px-4 py-3 font-semibold" style={{ color: NAVY }}>{p.target_margin_pct != null ? `${p.target_margin_pct}%` : "—"}</td>
                  <td className="px-4 py-3 text-gray-500">{p.min_margin_pct != null ? `${p.min_margin_pct}%` : "—"}</td>
                  <td className="px-4 py-3">
                    {p.realizedMargin != null
                      ? <span className="font-semibold" style={{ color: underRealized ? AMBER : EMERALD }}>{p.realizedMargin.toFixed(1)}%</span>
                      : <span className="text-gray-300">—</span>
                    }
                  </td>
                  <td className="px-4 py-3 text-gray-500">{p.max_discount_pct != null ? `${p.max_discount_pct}%` : "—"}</td>
                  <td className="px-4 py-3"><StatusFlag status={p.status} /></td>
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-400">No products match this filter</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}