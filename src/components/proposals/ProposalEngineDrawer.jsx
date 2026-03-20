import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { X, AlertTriangle, CheckCircle, ChevronRight, Info } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const TEAL = "#0a7ea4";

const STEPS = ["Customer & Product", "Price Build-up", "Review & Submit"];

export default function ProposalEngineDrawer({ onClose, onSubmitted, editProposal }) {
  const [step, setStep] = useState(0);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [priceRecord, setPriceRecord] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    type: "Price Change",
    customer_id: "",
    customer_name: "",
    customer_segment: "",
    product_id: "",
    product_name: "",
    product_group_l1: "",
    product_group_l2: "",
    species_l1: "",
    species_l2: "",
    base_cost: 0,
    freight_cost: 0,
    local_rmmc_override: 0,
    proposed_price: 0,
    floor_price: 0,
    valid_from: new Date().toISOString().split("T")[0],
    valid_to: "",
    justification: "",
    region: "",
    is_tender: false,
    ...editProposal,
  });

  const [exceptions, setExceptions] = useState([]);

  useEffect(() => {
    Promise.all([
      base44.entities.Customer.list(),
      base44.entities.Product.list(),
    ]).then(([c, p]) => { setCustomers(c); setProducts(p); });
  }, []);

  // Fetch active price record when customer + product are both selected
  useEffect(() => {
    if (form.customer_id && form.product_id) {
      base44.entities.PriceRecord.filter({
        customer_id: form.customer_id,
        product_id: form.product_id,
        status: "Active",
      }).then(records => {
        if (records.length > 0) {
          setPriceRecord(records[0]);
        } else {
          // fallback: match by name
          base44.entities.PriceRecord.filter({
            customer_name: form.customer_name,
            product_name: form.product_name,
            status: "Active",
          }).then(r => setPriceRecord(r[0] || null));
        }
      });
    } else {
      setPriceRecord(null);
    }
  }, [form.customer_id, form.product_id]);

  // When product is selected, seed base costs from product
  useEffect(() => {
    if (form.product_id) {
      const prod = products.find(p => p.id === form.product_id);
      if (prod) {
        setForm(f => ({
          ...f,
          product_name: prod.name,
          product_group_l1: prod.product_group_l1 || "",
          product_group_l2: prod.product_group_l2 || "",
          species_l1: prod.species_l1 || "",
          species_l2: prod.species_l2 || "",
          base_cost: prod.base_cost || 0,
          freight_cost: prod.freight_cost || 0,
          floor_price: prod.floor_price || 0,
          proposed_price: prod.list_price || 0,
        }));
      }
    }
  }, [form.product_id]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const selectedProduct = products.find(p => p.id === form.product_id);
  const listPrice = priceRecord?.list_price || selectedProduct?.list_price || 0;
  const currentNetPrice = priceRecord?.net_price || 0;

  // Reference build-up values from price record (or product fallback)
  const ref = {
    rmmc: priceRecord?.base_cost ?? form.base_cost,
    freight: priceRecord?.freight_cost ?? form.freight_cost,
    commission: priceRecord?.commission_cost ?? 0,
    discountReserve: priceRecord?.discount_cost ?? 0,
    other: priceRecord?.other_surcharges ?? 0,
    targetMargin: priceRecord?.target_margin_cad ?? 0,
  };

  // Effective RMMC: use override if set, else reference RMMC
  const effectiveRmmc = form.local_rmmc_override > 0 ? form.local_rmmc_override : ref.rmmc;
  const effectiveTotalCost = effectiveRmmc + ref.freight + ref.commission + ref.discountReserve + ref.other;
  const proposedMarginCad = form.proposed_price - effectiveTotalCost;
  const proposedMarginPct = form.proposed_price > 0 ? (proposedMarginCad / form.proposed_price) * 100 : 0;
  const discountFromList = listPrice > 0 ? ((listPrice - form.proposed_price) / listPrice) * 100 : 0;

  // Rule validation
  useEffect(() => {
    const triggered = [];
    const price = form.proposed_price;
    if (form.floor_price && price < form.floor_price) {
      triggered.push(`BLOCK: Price CAD ${price} is below floor price CAD ${form.floor_price}`);
    }
    if (discountFromList > 20 && form.customer_segment !== "A") {
      triggered.push(`WARN: Discount ${discountFromList.toFixed(1)}% exceeds 20% threshold for non-Strategic customers`);
    }
    if (proposedMarginPct < 25) {
      triggered.push(`WARN: Projected margin ${proposedMarginPct.toFixed(1)}% is below minimum 25% floor`);
    }
    if (form.type === "Exception Request" && !form.justification) {
      triggered.push(`INFO: Justification required for exception requests`);
    }
    setExceptions(triggered);
    setForm(f => ({
      ...f,
      exceptions_triggered: triggered,
      projected_margin_pct: proposedMarginPct,
      proposed_discount_pct: discountFromList,
      current_price: currentNetPrice,
    }));
  }, [form.proposed_price, form.floor_price, form.local_rmmc_override, effectiveTotalCost]);

  const handleCustomerSelect = (e) => {
    const c = customers.find(c => c.id === e.target.value);
    if (c) setForm(f => ({ ...f, customer_id: c.id, customer_name: c.name, customer_segment: c.segment || "", region: c.region || "" }));
  };

  const handleSubmit = async () => {
    setSaving(true);
    const hasBlock = exceptions.some(e => e.startsWith("BLOCK"));
    if (hasBlock) { setSaving(false); return; }
    const data = {
      ...form,
      proposal_number: `PRP-${Date.now().toString().slice(-6)}`,
      status: "Under Review",
      submitted_by: "Current User",
      submitted_by_role: "Pricing Manager",
      is_exception: form.type === "Exception Request",
    };
    if (editProposal?.id) {
      await base44.entities.Proposal.update(editProposal.id, data);
    } else {
      await base44.entities.Proposal.create(data);
    }
    setSaving(false);
    onSubmitted();
  };

  const blockers = exceptions.filter(e => e.startsWith("BLOCK"));

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-full max-w-xl bg-white shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ background: NAVY }}>
          <div>
            <h2 className="text-white font-bold text-base">New Price Proposal</h2>
            <p className="text-white/50 text-xs">Step {step + 1} of {STEPS.length} · {STEPS[step]}</p>
          </div>
          <button onClick={onClose}><X className="w-5 h-5 text-white/60 hover:text-white" /></button>
        </div>

        {/* Step indicator */}
        <div className="flex border-b border-gray-100">
          {STEPS.map((s, i) => (
            <button key={s} onClick={() => i < step && setStep(i)}
              className={`flex-1 py-3 text-xs font-medium transition-colors ${i === step ? "border-b-2 text-gray-800" : i < step ? "text-gray-500 hover:text-gray-700" : "text-gray-300"}`}
              style={{ borderColor: i === step ? MAGENTA : "transparent" }}>
              {i + 1}. {s}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* ── Step 0: Customer & Product ── */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Proposal Type</label>
                <select value={form.type} onChange={e => set("type", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  {["Price Change", "New Price", "Exception Request", "Tender"].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Customer</label>
                <select value={form.customer_id} onChange={handleCustomerSelect}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  <option value="">Select customer…</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.segment})</option>)}
                </select>
              </div>
              {form.customer_name && (
                <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
                  Segment: <strong>{form.customer_segment}</strong> · Region: <strong>{form.region}</strong>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Product</label>
                <select value={form.product_id}
                  onChange={e => { const p = products.find(p => p.id === e.target.value); if (p) set("product_id", p.id); }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  <option value="">Select product…</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}{p.product_group_l1 ? ` · ${p.product_group_l1}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              {form.product_id && selectedProduct && (
                <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-3 space-y-0.5">
                  {selectedProduct.product_group_l1 && <div>Group L1: <strong>{selectedProduct.product_group_l1}</strong></div>}
                  {selectedProduct.product_group_l2 && <div>Group L2: <strong>{selectedProduct.product_group_l2}</strong></div>}
                  {selectedProduct.species_l1 && <div>Species L1: <strong>{selectedProduct.species_l1}</strong></div>}
                  {selectedProduct.species_l2 && <div>Species L2: <strong>{selectedProduct.species_l2}</strong></div>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Valid From</label>
                  <input type="date" value={form.valid_from} onChange={e => set("valid_from", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Valid To</label>
                  <input type="date" value={form.valid_to} onChange={e => set("valid_to", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                  <input type="checkbox" checked={form.is_tender} onChange={e => set("is_tender", e.target.checked)} className="rounded" />
                  This is a tender / contract price
                </label>
              </div>
            </div>
          )}

          {/* ── Step 1: Price Build-up ── */}
          {step === 1 && (
            <div className="space-y-5">

              {/* Reference build-up */}
              <div>
                <div className="flex items-center gap-1.5 mb-2">
                  <Info className="w-3.5 h-3.5 text-gray-400" />
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Current Price Build-up (Reference)
                  </p>
                </div>
                <div className="bg-gray-50 rounded-lg overflow-hidden border border-gray-100">
                  <table className="w-full text-sm">
                    <tbody>
                      {[
                        { label: "RMMC (Base Cost)", value: ref.rmmc, color: NAVY },
                        { label: "Freight", value: ref.freight, color: TEAL },
                        { label: "Commission", value: ref.commission, color: TEAL },
                        { label: "Discount Reserve", value: ref.discountReserve, color: TEAL },
                        { label: "Other", value: ref.other, color: TEAL },
                      ].map(({ label, value, color }) => (
                        <tr key={label} className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-600">{label}</td>
                          <td className="px-4 py-2 text-right font-medium" style={{ color }}>CAD {value.toLocaleString("en-CA")}</td>
                        </tr>
                      ))}
                      <tr className="border-b border-gray-200 bg-gray-100">
                        <td className="px-4 py-2 font-semibold text-gray-700">Total Cost</td>
                        <td className="px-4 py-2 text-right font-bold" style={{ color: NAVY }}>
                          CAD {(ref.rmmc + ref.freight + ref.commission + ref.discountReserve + ref.other).toLocaleString("en-CA")}
                        </td>
                      </tr>
                      {ref.targetMargin > 0 && (
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-600">Target Margin</td>
                          <td className="px-4 py-2 text-right font-medium text-emerald-600">CAD {ref.targetMargin.toLocaleString("en-CA")}</td>
                        </tr>
                      )}
                      {form.floor_price > 0 && (
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-600">Floor Price</td>
                          <td className="px-4 py-2 text-right font-medium text-amber-600">CAD {form.floor_price.toLocaleString("en-CA")}</td>
                        </tr>
                      )}
                      {currentNetPrice > 0 && (
                        <tr className="border-b border-gray-100">
                          <td className="px-4 py-2 text-gray-600">Current Net Price</td>
                          <td className="px-4 py-2 text-right font-semibold text-gray-700">CAD {currentNetPrice.toLocaleString("en-CA")}</td>
                        </tr>
                      )}
                      {listPrice > 0 && (
                        <tr>
                          <td className="px-4 py-2 text-gray-600">List Price</td>
                          <td className="px-4 py-2 text-right font-medium text-gray-500">CAD {listPrice.toLocaleString("en-CA")}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {!priceRecord && form.product_id && (
                  <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> No active price record found — showing product defaults
                  </p>
                )}
              </div>

              {/* RMMC Override */}
              <div className="border border-dashed border-gray-300 rounded-lg p-4 space-y-3">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Proposed Changes</p>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">RMMC Override</label>
                    <p className="text-xs text-gray-400">Leave 0 to keep current RMMC</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-gray-400">CAD</span>
                    <input type="number" min={0} value={form.local_rmmc_override}
                      onChange={e => set("local_rmmc_override", parseFloat(e.target.value) || 0)}
                      className="w-28 border border-gray-200 rounded px-2 py-1.5 text-sm text-right focus:outline-none focus:border-blue-400" />
                  </div>
                </div>
                {form.local_rmmc_override > 0 && (
                  <div className="text-xs text-blue-700 bg-blue-50 rounded px-2 py-1.5">
                    RMMC overridden: <strong>CAD {ref.rmmc}</strong> → <strong>CAD {form.local_rmmc_override}</strong>
                    {" · "}New total cost: <strong>CAD {effectiveTotalCost.toLocaleString("en-CA")}</strong>
                  </div>
                )}

                <div className="border-t border-gray-100 pt-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-gray-700">New Proposed Price</label>
                      <p className="text-xs text-gray-400">Direct net price to propose</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-400">CAD</span>
                      <input type="number" min={0} value={form.proposed_price}
                        onChange={e => set("proposed_price", parseFloat(e.target.value) || 0)}
                        className="w-28 border border-gray-200 rounded px-2 py-1.5 text-sm text-right focus:outline-none focus:border-blue-400" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Projected outcome */}
              <div className="rounded-lg p-4 space-y-2" style={{ background: proposedMarginPct >= 25 ? "#f0fdf4" : "#fff7ed" }}>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Projected Outcome</p>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Discount from List</span>
                  <span className="font-medium text-gray-800">{discountFromList.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Margin CAD/t</span>
                  <span className={`font-bold ${proposedMarginCad >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                    CAD {proposedMarginCad.toLocaleString("en-CA")}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Margin %</span>
                  <span className={`font-bold ${proposedMarginPct >= 33 ? "text-emerald-600" : proposedMarginPct >= 25 ? "text-amber-600" : "text-red-500"}`}>
                    {proposedMarginPct.toFixed(1)}%
                  </span>
                </div>
                {currentNetPrice > 0 && (
                  <div className="flex justify-between text-sm border-t border-gray-100 pt-2">
                    <span className="text-gray-600">Δ vs Current Net Price</span>
                    <span className={`font-medium ${form.proposed_price >= currentNetPrice ? "text-emerald-600" : "text-red-500"}`}>
                      {form.proposed_price >= currentNetPrice ? "+" : ""}CAD {(form.proposed_price - currentNetPrice).toLocaleString("en-CA")}
                    </span>
                  </div>
                )}
              </div>

              {exceptions.length > 0 && (
                <div className="space-y-1.5">
                  {exceptions.map((ex, i) => (
                    <div key={i} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${ex.startsWith("BLOCK") ? "bg-red-50 text-red-700 border border-red-200" : ex.startsWith("WARN") ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-blue-50 text-blue-700 border border-blue-200"}`}>
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                      {ex}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Step 2: Review & Submit ── */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-xl p-4 space-y-2.5 text-sm">
                <p className="font-semibold text-gray-700 text-xs uppercase tracking-wide">Proposal Summary</p>
                {[
                  ["Customer", form.customer_name],
                  ["Segment", form.customer_segment],
                  ["Product", form.product_name],
                  ["Product Group", form.product_group_l1],
                  ["Species", form.species_l1],
                  ["Type", form.type],
                  ["Current Net Price", currentNetPrice > 0 ? `CAD ${currentNetPrice.toLocaleString("en-CA")}` : "—"],
                  ["Proposed Price", `CAD ${form.proposed_price?.toLocaleString("en-CA")}`],
                  ["Discount from List", `${discountFromList.toFixed(1)}%`],
                  ["Projected Margin", `${proposedMarginPct.toFixed(1)}%`],
                  ...(form.local_rmmc_override > 0 ? [["RMMC Override", `CAD ${form.local_rmmc_override.toLocaleString("en-CA")} (was CAD ${ref.rmmc.toLocaleString("en-CA")})`]] : []),
                  ["Valid", `${form.valid_from} → ${form.valid_to || "Open"}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-gray-500">{k}</span>
                    <span className="font-medium text-gray-800 text-right max-w-52 truncate">{v || "—"}</span>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Justification / Notes <span className="text-gray-400 font-normal">(required for exceptions)</span>
                </label>
                <textarea value={form.justification} onChange={e => set("justification", e.target.value)} rows={4}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none resize-none"
                  placeholder="Explain the rationale for this price proposal…" />
              </div>

              {blockers.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                  <strong>Cannot submit:</strong> Resolve the blocking issues before submitting.
                </div>
              )}
              {exceptions.filter(e => !e.startsWith("BLOCK")).length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-700 space-y-1">
                  <p className="font-semibold">Warnings (submission allowed):</p>
                  {exceptions.filter(e => !e.startsWith("BLOCK")).map((e, i) => <p key={i}>• {e}</p>)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-6 py-4 flex items-center justify-between bg-white">
          <button onClick={step === 0 ? onClose : () => setStep(s => s - 1)}
            className="text-sm text-gray-500 hover:text-gray-700 font-medium px-4 py-2 border border-gray-200 rounded-lg">
            {step === 0 ? "Cancel" : "Back"}
          </button>
          {step < STEPS.length - 1 ? (
            <button onClick={() => setStep(s => s + 1)}
              disabled={step === 0 && (!form.customer_id || !form.product_id)}
              className="flex items-center gap-2 text-sm font-semibold text-white px-5 py-2 rounded-lg disabled:opacity-40"
              style={{ background: NAVY }}>
              Continue <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={saving || blockers.length > 0}
              className="flex items-center gap-2 text-sm font-semibold text-white px-5 py-2 rounded-lg disabled:opacity-40"
              style={{ background: MAGENTA }}>
              {saving ? "Submitting…" : <><CheckCircle className="w-4 h-4" /> Submit for Approval</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}