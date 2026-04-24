import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/ui/StatusBadge";
import { Search, ChevronUp, ChevronDown, X, Pencil, Check } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";

const SEGMENTS = ["All Segments", "A", "B", "C", "D"];
const FAMILIES = ["All Families", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const STATUSES = ["All Status", "Active", "Expired"];
const REGIONS = ["All Regions", "Ontario", "Quebec", "British Columbia", "Alberta", "Manitoba", "Saskatchewan", "Atlantic"];

function SortIcon({ field, sort }) {
  if (sort.field !== field) return <ChevronUp className="w-3 h-3 opacity-20" />;
  return sort.dir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />;
}

export default function PriceList() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [segment, setSegment] = useState("All Segments");
  const [family, setFamily] = useState("All Families");
  const [status, setStatus] = useState("All Status");
  const [region, setRegion] = useState("All Regions");
  const [sort, setSort] = useState({ field: "customer_name", dir: "asc" });
  const [selected, setSelected] = useState(null);
  const [localRMMC, setLocalRMMC] = useState("");
  const [editingRMMC, setEditingRMMC] = useState(false);
  const [localAdjustment, setLocalAdjustment] = useState("");
  const [editingAdj, setEditingAdj] = useState(false);
  const [maxDiscounts, setMaxDiscounts] = useState({});
  const [editingMaxDisc, setEditingMaxDisc] = useState(null);

  const getMaxDiscount = (id) => maxDiscounts[id] ?? 5;

  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

  useEffect(() => {
    base44.entities.PriceRecord.list("-created_date", 200)
      .then(setRecords)
      .finally(() => setLoading(false));
  }, []);

  const filtered = records.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !q || r.customer_name?.toLowerCase().includes(q) || r.product_name?.toLowerCase().includes(q) || r.customer_code?.toLowerCase().includes(q) || r.product_code?.toLowerCase().includes(q);
    const matchSeg = segment === "All Segments" || r.customer_segment === segment;
    const matchFam = family === "All Families" || r.product_family === family;
    const matchStat = status === "All Status" || r.status === status;
    const matchReg = region === "All Regions" || r.region === region;
    return matchSearch && matchSeg && matchFam && matchStat && matchReg;
  }).sort((a, b) => {
    const va = sort.field === "max_discount_pct" ? getMaxDiscount(a.id) : (a[sort.field] ?? "");
    const vb = sort.field === "max_discount_pct" ? getMaxDiscount(b.id) : (b[sort.field] ?? "");
    return sort.dir === "asc" ? (va > vb ? 1 : -1) : (va < vb ? 1 : -1);
  });

  const handleSelectRecord = (r) => {
    setSelected(r);
    setLocalRMMC("");
    setEditingRMMC(false);
    setLocalAdjustment("");
    setEditingAdj(false);
  };

  const handleSort = (field) => {
    setSort(s => s.field === field ? { field, dir: s.dir === "asc" ? "desc" : "asc" } : { field, dir: "asc" });
  };

  const clearFilters = () => { setSearch(""); setSegment("All Segments"); setFamily("All Families"); setStatus("All Status"); setRegion("All Regions"); };
  const hasFilters = search || segment !== "All Segments" || family !== "All Families" || status !== "All Status" || region !== "All Regions";

  const cols = [
    { key: "customer_name", label: "Customer" },
    { key: "customer_segment", label: "Segment" },
    { key: "product_name", label: "Product" },
    { key: "net_price", label: "Net Price" },
    { key: "list_price", label: "List Price" },
    { key: "max_discount_pct", label: "Max Discount" },
    { key: "margin_pct", label: "Margin" },
    { key: "valid_to", label: "Valid To" },
    { key: "status", label: "Status" },
  ];

  return (
    <div className="flex h-full">
      {/* Main table area */}
      <div className="flex-1 flex flex-col min-w-0 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Price List</h1>
            <p className="text-sm text-gray-400">Customer-specific B2B contract prices · Canada</p>
          </div>
          <span className="text-xs font-medium px-2 py-1 rounded-full" style={{ background: "#becd3420", color: "#6b7a00", border: "1px solid #becd3460" }}>● Live – M3 via Fabric</span>
        </div>

        {/* Search + filters */}
        <div className="flex flex-wrap gap-2 mt-4 mb-4">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search customer, product, code…"
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-0"
              style={{ "--tw-ring-color": MAGENTA }}
            />
          </div>
          {[
            [segment, setSegment, SEGMENTS],
            [family, setFamily, FAMILIES],
            [status, setStatus, STATUSES],
            [region, setRegion, REGIONS],
          ].map(([val, setter, opts], i) => (
            <select key={i} value={val} onChange={e => setter(e.target.value)}
              className="text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white focus:outline-none text-gray-600">
              {opts.map(o => <option key={o}>{o}</option>)}
            </select>
          ))}
          {hasFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1 text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-2 hover:bg-gray-50">
              <X className="w-3 h-3" /> Clear
            </button>
          )}
          <span className="ml-auto self-center text-xs text-gray-400 font-medium">{filtered.length} records</span>
        </div>

        {/* Table */}
        <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 z-10">
              <tr>
                {cols.map(c => (
                  <th key={c.key} onClick={() => handleSort(c.key)}
                    className="px-4 py-3 text-left text-xs font-semibold text-gray-500 cursor-pointer hover:text-gray-800 whitespace-nowrap select-none">
                    <span className="flex items-center gap-1">{c.label} <SortIcon field={c.key} sort={sort} /></span>
                  </th>
                ))}
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(8).fill(0).map((_, i) => (
                  <tr key={i}><td colSpan={10} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-gray-400">No records match your filters</td></tr>
              ) : filtered.map(r => (
                <tr key={r.id}
                  onClick={() => handleSelectRecord(r)}
                  className={`border-t border-gray-50 cursor-pointer hover:bg-blue-50/40 transition-colors ${selected?.id === r.id ? "bg-blue-50/60" : ""}`}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-800">{r.customer_name}</div>
                    <div className="text-xs text-gray-400">{r.customer_code}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{r.customer_segment}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-800">{r.product_name}</div>
                    <div className="text-xs text-gray-400">{r.product_family}</div>
                  </td>
                  <td className="px-4 py-3 font-bold" style={{ color: NAVY }}>CAD {r.net_price?.toLocaleString("en-CA")}</td>
                  <td className="px-4 py-3 text-gray-500">CAD {r.list_price?.toLocaleString("en-CA")}</td>
                  <td className="px-4 py-3 text-gray-600" onClick={e => e.stopPropagation()}>
                    {editingMaxDisc === r.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          autoFocus
                          value={getMaxDiscount(r.id)}
                          onChange={e => setMaxDiscounts(m => ({ ...m, [r.id]: e.target.value === "" ? "" : parseFloat(e.target.value) }))}
                          onBlur={() => setEditingMaxDisc(null)}
                          onKeyDown={e => { if (e.key === "Enter" || e.key === "Escape") setEditingMaxDisc(null); }}
                          className="w-16 text-sm border border-gray-200 rounded px-1.5 py-0.5 focus:outline-none focus:ring-1 focus:ring-offset-0"
                          style={{ "--tw-ring-color": MAGENTA }}
                        />
                        <span className="text-gray-500">%</span>
                      </div>
                    ) : (
                      <button onClick={() => setEditingMaxDisc(r.id)} className="flex items-center gap-1 hover:text-gray-900 group">
                        <span>{getMaxDiscount(r.id)}%</span>
                        <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-60" />
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`font-semibold ${(r.margin_pct || 0) >= 33 ? "text-emerald-600" : (r.margin_pct || 0) >= 28 ? "text-amber-600" : "text-red-500"}`}>
                      {r.margin_pct?.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{r.valid_to ? new Date(r.valid_to).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" }) : "—"}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3">
                    <button onClick={e => { e.stopPropagation(); handleSelectRecord(r); }}
                      className="text-xs font-medium px-2 py-1 rounded border border-gray-200 hover:border-gray-300 text-gray-500">
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="w-80 flex-shrink-0 bg-white border-l border-gray-100 overflow-y-auto p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base" style={{ color: NAVY }}>Price Detail</h2>
            <button onClick={() => setSelected(null)}><X className="w-4 h-4 text-gray-400" /></button>
          </div>

          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Customer</p>
            <p className="font-semibold text-gray-800">{selected.customer_name}</p>
            <p className="text-xs text-gray-400">{selected.customer_code} · {selected.customer_segment}</p>
            <p className="text-xs text-gray-400">{selected.region}</p>
          </div>

          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Product</p>
            <p className="font-semibold text-gray-800">{selected.product_name}</p>
            <p className="text-xs text-gray-400">{selected.product_code} · {selected.product_family}</p>
          </div>

          {/* ── Price Build-up ── */}
          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Price Build-up</p>

            {/* Section A: Pre-calculated from data */}
            <p className="text-xs text-gray-400 mb-1">From data</p>
            <div className="bg-gray-50 rounded-lg p-3 space-y-1.5">
              {/* RMMC row with optional local override */}
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-1">
                  <span className="text-gray-500">RMMC</span>
                  <button onClick={() => setEditingRMMC(v => !v)} className="text-gray-300 hover:text-gray-500">
                    <Pencil className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {localRMMC !== "" && (
                    <span className="text-xs line-through text-gray-300 mr-1">
                      CAD {(selected.base_cost || 0).toLocaleString("en-CA")}
                    </span>
                  )}
                  <span className={localRMMC !== "" ? "font-semibold text-orange-600" : "text-gray-700"}>
                    CAD {localRMMC !== "" ? parseFloat(localRMMC).toLocaleString("en-CA") : (selected.base_cost || 0).toLocaleString("en-CA")}
                  </span>
                </div>
              </div>
              {editingRMMC && (
                <div className="flex items-center gap-1 pb-1">
                  <input
                    type="number"
                    value={localRMMC}
                    onChange={e => setLocalRMMC(e.target.value)}
                    placeholder={`Override (data: ${selected.base_cost || 0})`}
                    className="flex-1 text-xs border border-orange-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-orange-300"
                  />
                  <button onClick={() => setEditingRMMC(false)} className="text-emerald-600 hover:text-emerald-700">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => { setLocalRMMC(""); setEditingRMMC(false); }} className="text-gray-400 hover:text-gray-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {localRMMC !== "" && (
                <div className="text-xs text-orange-500 bg-orange-50 rounded px-2 py-1">
                  Local override active — original: CAD {(selected.base_cost || 0).toLocaleString("en-CA")}
                </div>
              )}

              {[
                ["Target Margin", num(selected.target_margin_cad)],
                ["Freight Cost", num(selected.freight_cost)],
                ["Commission Cost", num(selected.commission_cost)],
                ["Discount Cost", num(selected.discount_cost)],
                ["Other Costs", num(selected.other_surcharges)],
              ].map(([label, val]) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-gray-500">{label}</span>
                  <span className="text-gray-700">
                    {val != null ? `CAD ${val.toLocaleString("en-CA")}` : <span className="text-gray-300 text-xs">—</span>}
                  </span>
                </div>
              ))}

              <div className="border-t border-gray-200 pt-1.5 flex justify-between text-sm font-semibold text-gray-800">
                <span>Total Cost</span>
                <span>CAD {(selected.total_cost || 0).toLocaleString("en-CA")}</span>
              </div>
            </div>

            {/* Avg Discount YTD */}
            {num(selected.avg_discount_ytd) != null && (
              <div className="flex justify-between text-sm px-1 pt-1">
                <span className="text-gray-400">Avg Discount YTD</span>
                <span className="font-medium text-gray-600">{selected.avg_discount_ytd.toFixed(1)}%</span>
              </div>
            )}

            {/* Section B: Local adjustments */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-gray-400">Local adjustments</p>
                <button onClick={() => setEditingAdj(v => !v)} className="text-xs text-blue-500 hover:text-blue-700 flex items-center gap-0.5">
                  <Pencil className="w-3 h-3" /> Edit
                </button>
              </div>
              {editingAdj ? (
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={localAdjustment}
                    onChange={e => setLocalAdjustment(e.target.value)}
                    placeholder="CAD adjustment (+ or –)"
                    className="flex-1 text-xs border border-blue-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-300"
                  />
                  <button onClick={() => setEditingAdj(false)} className="text-emerald-600 hover:text-emerald-700">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => { setLocalAdjustment(""); setEditingAdj(false); }} className="text-gray-400 hover:text-gray-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex justify-between text-sm px-1">
                  <span className="text-gray-500">Adjustment</span>
                  <span className={localAdjustment !== "" ? "font-medium text-blue-600" : "text-gray-300 text-xs"}>
                    {localAdjustment !== "" ? `CAD ${parseFloat(localAdjustment) >= 0 ? "+" : ""}${parseFloat(localAdjustment).toLocaleString("en-CA")}` : "None"}
                  </span>
                </div>
              )}
            </div>

            {/* Final net price */}
            <div className="border-t border-gray-100 pt-2 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">List Price</span>
                <span className="text-gray-600">CAD {selected.list_price?.toLocaleString("en-CA") ?? "—"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Discount applied</span>
                <span className="text-gray-600">{selected.discount_pct ?? "—"}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Max Discount</span>
                <span className={`font-medium ${(selected.discount_pct ?? 0) > getMaxDiscount(selected.id) ? "text-red-600" : "text-gray-600"}`}>
                  {getMaxDiscount(selected.id)}%
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold mt-1">
                <span style={{ color: NAVY }}>Net Price</span>
                <span style={{ color: NAVY }}>
                  CAD {(
                    (selected.net_price || 0) + (localAdjustment !== "" ? parseFloat(localAdjustment) || 0 : 0)
                  ).toLocaleString("en-CA")}
                </span>
              </div>
              {localAdjustment !== "" && (
                <div className="text-xs text-blue-500 text-right">incl. local adj. · base: CAD {selected.net_price?.toLocaleString("en-CA")}</div>
              )}
            </div>

            {/* Margin summary */}
            <div className="rounded-lg p-3" style={{ background: "#f0fdf4" }}>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Margin CAD</span>
                <span className="font-semibold text-emerald-700">CAD {selected.margin_cad?.toLocaleString("en-CA") ?? "—"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Margin %</span>
                <span className="font-bold text-emerald-700">{selected.margin_pct?.toFixed(1) ?? "—"}%</span>
              </div>
            </div>

            {/* Floor Price & RSP */}
            <div className="rounded-lg border border-gray-100 p-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Floor Price</span>
                <span className={num(selected.floor_price) != null ? "font-semibold text-red-600" : "text-gray-300 text-xs"}>
                  {num(selected.floor_price) != null ? `CAD ${selected.floor_price.toLocaleString("en-CA")}` : "Not set"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">RSP</span>
                <span className={num(selected.rsp) != null ? "font-semibold text-purple-600" : "text-gray-300 text-xs"}>
                  {num(selected.rsp) != null ? `CAD ${selected.rsp.toLocaleString("en-CA")}` : "Not set"}
                </span>
              </div>
            </div>
          </div>

          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-2">Validity</p>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">From</span>
              <span>{selected.valid_from ? new Date(selected.valid_from).toLocaleDateString("en-CA") : "—"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">To</span>
              <span>{selected.valid_to ? new Date(selected.valid_to).toLocaleDateString("en-CA") : "—"}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400 uppercase tracking-wide">Status</p>
            <StatusBadge status={selected.status} />
          </div>

          {selected.is_tender && (
            <div className="text-xs text-purple-700 bg-purple-50 border border-purple-100 rounded-lg px-3 py-2">
              🏷 Tender / Contract price · {selected.contract_reference}
            </div>
          )}
        </div>
      )}
    </div>
  );
}