import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Package } from "lucide-react";

import ClassificationKpis    from "@/components/product-portfolio/ClassificationKpis";
import MarginByClassChart     from "@/components/product-portfolio/MarginByClassChart";
import PricingGuardrailsTable from "@/components/product-portfolio/PricingGuardrailsTable";
import UnderPricedSpecialty   from "@/components/product-portfolio/UnderPricedSpecialty";

const NAVY = "#104a85";

const TABS = [
  { key: "overview",    label: "Margin Analysis" },
  { key: "guardrails",  label: "Pricing Guardrails" },
  { key: "specialty",   label: "Specialty Flags" },
];

export default function ProductPortfolioPricing() {
  const [products, setProducts]       = useState([]);
  const [sales, setSales]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [activeTab, setActiveTab]     = useState("overview");

  useEffect(() => {
    Promise.all([
      base44.entities.Product.list("name", 200),
      base44.entities.RealizedSale.list("-sale_date", 1000),
    ]).then(([p, s]) => {
      setProducts(p);
      setSales(s);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-72 bg-gray-100 rounded-lg animate-pulse" />
        <div className="grid grid-cols-4 gap-4">
          {Array(4).fill(0).map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
        <div className="h-64 bg-gray-100 rounded-xl animate-pulse" />
      </div>
    );
  }

  const hasData = products.length > 0;

  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Analytics</span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Product Portfolio Pricing</h1>
        <p className="text-sm text-gray-400 mt-0.5">
          Commodity vs specialty pricing logic · margin guardrails · classification-driven pricing strategy
        </p>
      </div>

      {!hasData ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-400">
          <Package className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="font-semibold text-gray-600 mb-1">No product data found</p>
          <p className="text-sm">Add products with classification data to activate this module.</p>
        </div>
      ) : (
        <>
          {/* KPIs + classification pills */}
          <ClassificationKpis products={products} realizedSales={sales} />

          {/* Tabs */}
          <div className="flex items-center gap-1 bg-white rounded-xl border border-gray-100 shadow-sm p-1 w-fit">
            {TABS.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)}
                className="px-4 py-2 rounded-lg text-xs font-semibold transition-colors"
                style={activeTab === t.key ? { background: NAVY, color: "#fff" } : { color: "#6b7280" }}>
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "overview" && (
            <MarginByClassChart products={products} realizedSales={sales} />
          )}

          {activeTab === "guardrails" && (
            <PricingGuardrailsTable products={products} realizedSales={sales} />
          )}

          {activeTab === "specialty" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <UnderPricedSpecialty products={products} realizedSales={sales} />
              {/* Classification breakdown summary */}
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <h3 className="font-semibold text-sm mb-0.5" style={{ color: NAVY }}>Classification Pricing Logic</h3>
                <p className="text-xs text-gray-400 mb-4">Pricing rules and guardrails by product tier</p>
                <div className="space-y-3">
                  {[
                    {
                      cls: "Commodity",
                      color: "#104a85",
                      bg: "#f0f4fa",
                      border: "#c7d9ef",
                      rule: "Competitive pricing with volume focus. Thin margins acceptable — maximize throughput. Hard floor enforced. Discount band 10–14%.",
                      guardrail: "Min margin ≥ 15–18% · Floor price strict · No specialty premium",
                    },
                    {
                      cls: "Specialty",
                      color: "#c70d6d",
                      bg: "#fdf0f6",
                      border: "#f0a8cc",
                      rule: "Value-based pricing tied to formulation differentiation. Margin premium expected. Discount band 6–9%. Exceptions require approval.",
                      guardrail: "Min margin ≥ 24–30% · List price anchored to value · Discount cap enforced",
                    },
                    {
                      cls: "Premium Specialty",
                      color: "#7a8520",
                      bg: "#f8fae8",
                      border: "#d8e07a",
                      rule: "Premium value-based pricing. Patented or high-IP products. Discount band ≤ 5%. Floor price near list price — minimal flex.",
                      guardrail: "Min margin ≥ 32–35% · Price floor = 85% of list · Director approval for exceptions",
                    },
                  ].map(item => (
                    <div key={item.cls} className="rounded-xl border p-3" style={{ background: item.bg, borderColor: item.border }}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                        <span className="text-xs font-bold" style={{ color: item.color }}>{item.cls}</span>
                      </div>
                      <p className="text-xs text-gray-600 mb-1.5 leading-relaxed">{item.rule}</p>
                      <p className="text-xs text-gray-400 bg-white/60 rounded-lg px-2 py-1 font-medium">{item.guardrail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}