import { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Compass, TrendingUp, ChevronRight, ChevronDown, Info, Star, AlertTriangle } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const TEAL = "#0a7ea4";

const GUIDANCE_DATA = [
  {
    id: 1, product: "Premium Beef Ration 18%", family: "Beef Cattle", segment: "A",
    region: "Ontario", customer: "Ridgewood Farms",
    currentPrice: 646, floor: 580, target: 660, stretch: 700, guidance: 668,
    confidence: 88, lastUpdated: "2026-03-01",
    rationale: "Cost base increased +3.2% YoY due to corn and soy inputs. Competitor index indicates CAD 672 average in Ontario market. Customer has strong realization history (95%). Recommend +3.4% increase to target band.",
    drivers: ["Cost increase +3.2%", "Competitor benchmark CAD 672", "Strong realization history", "Strategic tier — low churn risk"],
    status: "Below Target"
  },
  {
    id: 2, product: "Dairy Lactation Blend", family: "Dairy Cattle", segment: "B",
    region: "Ontario", customer: "Ontario Dairy Group",
    currentPrice: 684, floor: 610, target: 690, stretch: 720, guidance: 695,
    confidence: 82, lastUpdated: "2026-03-01",
    rationale: "Current price is at the lower end of target band. High-volume customer with stable purchasing patterns. Seasonal uplift opportunity in March-April. Guidance: modest +1.6% to strengthen position within target.",
    drivers: ["Seasonal demand Q1", "Large volume account", "Stable realization 94%", "Margin headroom available"],
    status: "At Target"
  },
  {
    id: 3, product: "Finisher Swine Mix", family: "Swine", segment: "B",
    region: "Quebec", customer: "Québec Porc Inc",
    currentPrice: 595, floor: 540, target: 615, stretch: 645, guidance: 612,
    confidence: 74, lastUpdated: "2026-02-15",
    rationale: "Price has been below target for 2 quarters. QC market shows low competitor pressure (index CAD 608). Incremental +2.9% aligns with target. Note: Quebec market more price-sensitive — moderate to low churn risk.",
    drivers: ["Price below target band", "QC index CAD 608", "Moderate elasticity", "Volume steady"],
    status: "Below Target"
  },
  {
    id: 4, product: "Atlantic Salmon Feed", family: "Aquaculture", segment: "A",
    region: "British Columbia", customer: "BC Aquatech",
    currentPrice: 1104, floor: 950, target: 1110, stretch: 1200, guidance: 1130,
    confidence: 91, lastUpdated: "2026-03-01",
    rationale: "Aquaculture feed costs increased significantly (+5.1% input cost rise). BC market index at CAD 1140. Strong strategic relationship and growing volume justifies CAD 1130 guidance — within target and below stretch.",
    drivers: ["Input cost rise +5.1%", "Market index CAD 1140", "Volume growth trajectory", "No near-term competitor threat"],
    status: "Below Stretch"
  },
  {
    id: 5, product: "Layer Hen Complete", family: "Poultry", segment: "D",
    region: "Manitoba", customer: "Sunrise Livestock",
    currentPrice: 504, floor: 480, target: 530, stretch: 560, guidance: 525,
    confidence: 65, lastUpdated: "2026-02-20",
    rationale: "Current net price is below target. This segment shows moderate price sensitivity but recent invoice discounting (10%) is eroding margin. Floor recovery of ~+4% is feasible. Customer at risk if increase >6%.",
    drivers: ["Currently below target", "High discount rate 10%", "Moderate price sensitivity", "Floor pressure"],
    status: "Below Target"
  },
  {
    id: 6, product: "Mineral Premix Pro", family: "Minerals & Supplements", segment: "C",
    region: "Alberta", customer: "Western Grain Partners",
    currentPrice: 1656, floor: 1500, target: 1700, stretch: 1850, guidance: 1720,
    confidence: 79, lastUpdated: "2026-03-01",
    rationale: "Minerals category has highest margin potential (40%+). Current price is below target. Mineral input costs stable. Recommend +3.9% to strengthen target position. Low churn risk for Standard tier in this category.",
    drivers: ["Below target", "Stable input costs", "High-margin category", "Standard segment — moderate risk"],
    status: "Below Target"
  },
];

const FAMILIES  = ["All", "Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];
const SEGMENTS  = ["All", "A", "B", "C", "D"];
const STATUSES  = ["All", "Below Target", "At Target", "Below Stretch", "Above Stretch"];

function ConfidenceBar({ pct }) {
  const color = pct >= 85 ? "#059669" : pct >= 70 ? TEAL : MAGENTA;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 bg-gray-100 rounded-full h-1.5">
        <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-xs font-semibold" style={{ color }}>{pct}%</span>
    </div>
  );
}

function PriceBand({ floor, target, stretch, current, guidance }) {
  const min = floor * 0.95;
  const max = stretch * 1.05;
  const range = max - min;
  const pct = v => `${Math.max(0, Math.min(100, ((v - min) / range) * 100)).toFixed(1)}%`;
  return (
    <div className="relative mt-2 mb-1">
      <div className="h-4 rounded-full bg-gray-100 relative overflow-visible">
        {/* Floor to stretch gradient */}
        <div className="absolute h-full rounded-full opacity-30"
          style={{ left: pct(floor), width: `calc(${pct(stretch)} - ${pct(floor)})`, background: `linear-gradient(to right, ${TEAL}, ${LIME})` }} />
        {/* Target zone */}
        <div className="absolute h-full rounded"
          style={{ left: pct(target), width: `calc(${pct(stretch)} - ${pct(target)})`, background: "#059669", opacity: 0.15 }} />
        {/* Current price marker */}
        <div className="absolute top-0 h-full w-0.5 rounded" title={`Current: ${current}`}
          style={{ left: pct(current), background: NAVY, zIndex: 10 }} />
        {/* Guidance marker */}
        <div className="absolute -top-0.5 h-5 w-1 rounded" title={`Guidance: ${guidance}`}
          style={{ left: pct(guidance), background: MAGENTA, zIndex: 10 }} />
      </div>
      <div className="flex justify-between text-xs text-gray-300 mt-0.5">
        <span>Floor {floor}</span>
        <span>Target {target}</span>
        <span>Stretch {stretch}</span>
      </div>
      <div className="flex gap-3 mt-1 text-xs">
        <span className="flex items-center gap-1 text-gray-500"><span className="w-2 h-0.5 inline-block" style={{ background: NAVY }} /> Current: {current}</span>
        <span className="flex items-center gap-1 text-gray-500"><span className="w-2 h-2 rounded-sm inline-block" style={{ background: MAGENTA }} /> Guidance: {guidance}</span>
      </div>
    </div>
  );
}

export default function PriceGuidance() {
  const [familyFilter, setFamilyFilter] = useState("All");
  const [segmentFilter, setSegmentFilter] = useState("All");
  const [statusFilter, setStatusFilter]   = useState("All");
  const [expanded, setExpanded]           = useState(null);

  const filtered = GUIDANCE_DATA.filter(g => {
    const mF = familyFilter  === "All" || g.family   === familyFilter;
    const mS = segmentFilter === "All" || g.segment  === segmentFilter;
    const mSt = statusFilter === "All" || g.status   === statusFilter;
    return mF && mS && mSt;
  });

  const belowTarget = GUIDANCE_DATA.filter(g => g.status === "Below Target").length;
  const avgConfidence = Math.round(GUIDANCE_DATA.reduce((s,g)=>s+g.confidence,0) / GUIDANCE_DATA.length);

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Pricing Execution</span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Price Guidance</h1>
        <p className="text-sm text-gray-400 mt-0.5">System-recommended pricing · floor / target / stretch bands · confidence-rated</p>
      </div>



      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Guidance Available",  value: GUIDANCE_DATA.length,  sub: "Customer-product pairs", color: NAVY },
          { label: "Below Target",        value: belowTarget,           sub: "Uplift opportunity",     color: MAGENTA },
          { label: "Avg Confidence",      value: `${avgConfidence}%`,   sub: "Model reliability",      color: "#059669" },
          { label: "Est. Uplift Pool",    value: "CAD 228K",            sub: "If all guidance applied", color: TEAL },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center gap-3 flex-wrap">
        {[
          { label: "Family",  value: familyFilter,  set: setFamilyFilter,  opts: FAMILIES },
          { label: "Segment", value: segmentFilter, set: setSegmentFilter, opts: SEGMENTS },
          { label: "Status",  value: statusFilter,  set: setStatusFilter,  opts: STATUSES },
        ].map(({ label, value, set, opts }) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-gray-500">{label}:</span>
            <select value={value} onChange={e => set(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none">
              {opts.map(o => <option key={o}>{o}</option>)}
            </select>
          </div>
        ))}
        <span className="text-xs text-gray-400 ml-auto">{filtered.length} of {GUIDANCE_DATA.length} shown</span>
      </div>

      {/* Guidance Cards */}
      <div className="space-y-3">
        {filtered.map(g => {
          const isExp = expanded === g.id;
          const priceDiff = g.guidance - g.currentPrice;
          const pctDiff   = ((priceDiff / g.currentPrice) * 100).toFixed(1);
          return (
            <div key={g.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <button className="w-full px-5 py-4 text-left hover:bg-gray-50" onClick={() => setExpanded(isExp ? null : g.id)}>
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-semibold text-sm text-gray-800">{g.product}</p>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{g.family}</span>
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style={g.status === "At Target"
                          ? { background: "#becd3425", color: "#6b7a00", border: "1px solid #becd34" }
                          : g.status === "Below Target"
                          ? { background: "#f0f9ff", color: "#0369a1" }
                          : { background: "#eff6ff", color: "#1d4ed8" }}
                      >{g.status}</span>
                    </div>
                    <p className="text-xs text-gray-400">{g.customer} · {g.segment} · {g.region}</p>
                  </div>

                  <div className="hidden md:grid grid-cols-3 gap-6 text-center flex-shrink-0">
                    <div>
                      <p className="text-xs text-gray-400">Current</p>
                      <p className="font-bold text-sm" style={{ color: NAVY }}>CAD {g.currentPrice}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Guidance</p>
                      <p className="font-bold text-sm" style={{ color: MAGENTA }}>CAD {g.guidance}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400">Uplift</p>
                      <p className={`font-bold text-sm ${priceDiff >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                        {priceDiff >= 0 ? "+" : ""}CAD {priceDiff} ({pctDiff}%)
                      </p>
                    </div>
                  </div>

                  <div className="w-28 flex-shrink-0 hidden lg:block">
                    <p className="text-xs text-gray-400 mb-1">Confidence</p>
                    <ConfidenceBar pct={g.confidence} />
                  </div>

                  {isExp ? <ChevronDown className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" /> : <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" />}
                </div>

                <div className="mt-3">
                  <PriceBand floor={g.floor} target={g.target} stretch={g.stretch} current={g.currentPrice} guidance={g.guidance} />
                </div>
              </button>

              {isExp && (
                <div className="bg-gray-50 border-t border-gray-100 px-5 py-4 space-y-4">
                  <div className="bg-white rounded-xl border border-gray-100 p-4">
                    <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">AI Pricing Rationale</p>
                    <p className="text-xs text-gray-600 leading-relaxed">{g.rationale}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-gray-600 mb-2">Key Drivers</p>
                    <div className="flex flex-wrap gap-2">
                      {g.drivers.map((d, i) => (
                        <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700">{d}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Link to={createPageUrl("PricingSimulation")} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-gray-200 text-gray-600 bg-white hover:bg-gray-50">
                      Simulate Impact
                    </Link>
                    <Link to={createPageUrl("Proposals")} className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-white" style={{ background: MAGENTA }}>
                      <Star className="w-3 h-3" /> Create Proposal
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}