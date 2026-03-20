import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Shield, Edit2, ToggleLeft, ToggleRight, X, Save, AlertTriangle, Info, Ban, ChevronDown, ChevronRight } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";

const CATEGORIES = ["Margin Floor", "Discount Limit", "Approval Threshold", "Review Frequency", "Tender Rule", "Segment Rule"];
const SEVERITIES = ["Block", "Warn", "Info"];
const APPROVERS = ["None", "Pricing Manager", "Regional Manager", "Finance Director"];
const OPERATORS = ["equals", "less_than", "greater_than", "less_than_or_equal", "greater_than_or_equal", "in"];
const SEGMENTS = ["Strategic", "Key Account", "Standard", "Small/Medium"];
const FAMILIES = ["Beef Cattle", "Dairy Cattle", "Swine", "Poultry", "Aquaculture", "Minerals & Supplements"];

const ACTION_TYPES = [
  { value: "warn",               label: "⚠️  Warn",                    hasValue: false, valueLabel: null,          description: "Show a warning to the user but allow submission" },
  { value: "block",              label: "🚫  Block",                   hasValue: false, valueLabel: null,          description: "Prevent submission entirely until resolved" },
  { value: "auto_reject",        label: "✗  Auto-Reject",             hasValue: false, valueLabel: null,          description: "Automatically reject the proposal with a reason" },
  { value: "flag_for_review",    label: "🚩  Flag for Review",         hasValue: false, valueLabel: null,          description: "Mark the proposal for mandatory manual review" },
  { value: "require_approval",   label: "✔  Require Approval",        hasValue: false, valueLabel: null,          description: "Route to approver defined in 'Requires Approval From'" },
  { value: "cap_discount",       label: "✂️  Cap Discount at X%",      hasValue: true,  valueLabel: "Cap % limit", description: "Hard-cap the discount at the specified percentage" },
  { value: "adjust_margin_floor",label: "↑  Adjust Margin Floor to X%",hasValue: true,  valueLabel: "Floor %",    description: "Override the product margin floor for this rule scope" },
  { value: "notify",             label: "📣  Notify Team",             hasValue: false, valueLabel: null,          description: "Send a notification to the pricing team (no block)" },
];

const severityConfig = {
  Block: { icon: Ban, color: "text-red-600", bg: "bg-red-50 border-red-200", badge: "bg-red-100 text-red-700" },
  Warn: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50 border-amber-200", badge: "bg-amber-100 text-amber-700" },
  Info: { icon: Info, color: "text-blue-600", bg: "bg-blue-50 border-blue-200", badge: "bg-blue-100 text-blue-700" },
};

const emptyRule = {
  rule_code: "",
  name: "",
  description: "",
  category: "Margin Floor",
  condition_field: "margin_pct",
  condition_operator: "less_than",
  condition_value: "",
  action_type: "warn",
  action_message: "",
  action_value: null,
  threshold_value: null,
  severity: "Warn",
  requires_approval_from: "Pricing Manager",
  active: true,
  applies_to_segments: [],
  applies_to_families: [],
};

export default function BusinessRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editRule, setEditRule] = useState(null);
  const [form, setForm] = useState(emptyRule);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("All");
  const [expanded, setExpanded] = useState(null);

  const load = () => {
    base44.entities.BusinessRule.list().then(setRules).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleEdit = (rule) => {
    setEditRule(rule);
    setForm(rule);
    setShowForm(true);
  };

  const handleNew = () => {
    setEditRule(null);
    setForm(emptyRule);
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    if (editRule?.id) {
      await base44.entities.BusinessRule.update(editRule.id, form);
    } else {
      await base44.entities.BusinessRule.create({ ...form, rule_code: `BR-${Date.now().toString().slice(-4)}` });
    }
    setSaving(false);
    setShowForm(false);
    load();
  };

  const handleToggle = async (rule) => {
    await base44.entities.BusinessRule.update(rule.id, { active: !rule.active });
    load();
  };

  const categories = ["All", ...CATEGORIES];
  const filtered = filter === "All" ? rules : rules.filter(r => r.category === filter);

  const toggleSegment = (seg) => {
    const arr = form.applies_to_segments || [];
    set("applies_to_segments", arr.includes(seg) ? arr.filter(s => s !== seg) : [...arr, seg]);
  };

  const toggleFamily = (fam) => {
    const arr = form.applies_to_families || [];
    set("applies_to_families", arr.includes(fam) ? arr.filter(f => f !== fam) : [...arr, fam]);
  };

  return (
    <div className="p-6 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Business Rules</h1>
          <p className="text-sm text-gray-400">Pricing policy engine · {rules.filter(r => r.active).length} active rules</p>
        </div>
        <button onClick={handleNew}
          className="flex items-center gap-2 text-sm font-semibold text-white px-4 py-2 rounded-lg"
          style={{ background: MAGENTA }}>
          <Plus className="w-4 h-4" /> New Rule
        </button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 mb-5 flex-wrap">
        {categories.map(c => (
          <button key={c} onClick={() => setFilter(c)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filter === c ? "text-white" : "text-gray-500 hover:text-gray-700 bg-gray-100"}`}
            style={filter === c ? { background: NAVY } : {}}>
            {c}
            {c !== "All" && <span className="ml-1 text-xs opacity-60">({rules.filter(r => r.category === c).length})</span>}
          </button>
        ))}
      </div>

      {/* Rules list */}
      {loading ? (
        <div className="space-y-2">
          {Array(6).fill(0).map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Shield className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No rules in this category</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {filtered.map((rule, idx) => {
            const sev = severityConfig[rule.severity] || severityConfig.Info;
            const SevIcon = sev.icon;
            const at = ACTION_TYPES.find(a => a.value === rule.action_type);
            const isExpanded = expanded === rule.id;
            return (
              <div key={rule.id} className={`${idx > 0 ? "border-t border-gray-50" : ""} ${!rule.active ? "opacity-50" : ""}`}>
                {/* Row */}
                <button
                  className="w-full flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 text-left transition-colors"
                  onClick={() => setExpanded(isExpanded ? null : rule.id)}>
                  {/* Severity icon */}
                  <div className={`p-1.5 rounded-lg border flex-shrink-0 ${sev.bg}`}>
                    <SevIcon className={`w-3.5 h-3.5 ${sev.color}`} />
                  </div>
                  {/* Name + code */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-gray-800">{rule.name}</span>
                      <span className="text-xs font-mono text-gray-300">{rule.rule_code}</span>
                    </div>
                    {!isExpanded && rule.description && (
                      <p className="text-xs text-gray-400 truncate mt-0.5">{rule.description}</p>
                    )}
                  </div>
                  {/* Category + action + severity badges */}
                  <div className="hidden md:flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">{rule.category}</span>
                    {at && (
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {at.label}{at.hasValue && rule.action_value != null ? ` → ${rule.action_value}%` : ""}
                      </span>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${sev.badge}`}>{rule.severity}</span>
                  </div>
                  {/* Toggle + Edit */}
                  <div className="flex items-center gap-2 flex-shrink-0" onClick={e => e.stopPropagation()}>
                    <button onClick={() => handleToggle(rule)} className={rule.active ? "text-emerald-500" : "text-gray-300"}>
                      {rule.active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                    </button>
                    <button onClick={() => handleEdit(rule)} className="text-gray-300 hover:text-gray-600">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-gray-300 flex-shrink-0 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                </button>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-5 pb-4 pt-1 bg-gray-50 border-t border-gray-100">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Description + condition */}
                      <div className="md:col-span-2 space-y-3">
                        {rule.description && (
                          <p className="text-sm text-gray-600">{rule.description}</p>
                        )}
                        <div className="flex flex-wrap gap-2 items-center text-xs">
                          <span className="text-gray-400 font-medium">Condition:</span>
                          <span className="bg-white border border-gray-200 rounded px-2 py-0.5 font-mono text-gray-700">
                            {rule.condition_field} {rule.condition_operator?.replace(/_/g, " ")} {rule.condition_value}
                          </span>
                        </div>
                        {at && (
                          <div className="flex flex-wrap gap-2 items-center text-xs">
                            <span className="text-gray-400 font-medium">Consequence:</span>
                            <span className="bg-indigo-50 border border-indigo-100 rounded px-2 py-0.5 text-indigo-700 font-medium">
                              {at.label}{at.hasValue && rule.action_value != null ? ` → ${rule.action_value}%` : ""}
                            </span>
                            <span className="text-gray-400 italic">{at.description}</span>
                          </div>
                        )}
                        {rule.action_message && (
                          <div className="text-xs text-gray-500 bg-white border border-gray-200 rounded-lg px-3 py-2 italic">
                            "{rule.action_message}"
                          </div>
                        )}
                      </div>
                      {/* Scope */}
                      <div className="space-y-2">
                        {rule.requires_approval_from && rule.requires_approval_from !== "None" && (
                          <div className="text-xs">
                            <span className="text-gray-400">Approver: </span>
                            <span className="font-medium text-gray-700">{rule.requires_approval_from}</span>
                          </div>
                        )}
                        {rule.applies_to_segments?.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Segments</p>
                            <div className="flex flex-wrap gap-1">
                              {rule.applies_to_segments.map(s => (
                                <span key={s} className="text-xs px-1.5 py-0.5 rounded bg-blue-50 text-blue-600">{s}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {rule.applies_to_families?.length > 0 && (
                          <div>
                            <p className="text-xs text-gray-400 mb-1">Product Families</p>
                            <div className="flex flex-wrap gap-1">
                              {rule.applies_to_families.map(f => (
                                <span key={f} className="text-xs px-1.5 py-0.5 rounded bg-purple-50 text-purple-600">{f}</span>
                              ))}
                            </div>
                          </div>
                        )}
                        {!rule.applies_to_segments?.length && !rule.applies_to_families?.length && (
                          <p className="text-xs text-gray-400 italic">Applies to all segments & families</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-screen overflow-y-auto m-4">
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ background: NAVY }}>
              <h2 className="text-white font-bold">{editRule ? "Edit Rule" : "New Business Rule"}</h2>
              <button onClick={() => setShowForm(false)}><X className="w-5 h-5 text-white/60 hover:text-white" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Rule Name</label>
                  <input value={form.name} onChange={e => set("name", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="e.g., Minimum Margin Floor" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Category</label>
                  <select value={form.category} onChange={e => set("category", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Severity</label>
                  <select value={form.severity} onChange={e => set("severity", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {SEVERITIES.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1">Description</label>
                <textarea value={form.description} onChange={e => set("description", e.target.value)} rows={2}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none resize-none" />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Condition Field</label>
                  <input value={form.condition_field} onChange={e => set("condition_field", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="margin_pct" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Operator</label>
                  <select value={form.condition_operator} onChange={e => set("condition_operator", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                    {OPERATORS.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Value</label>
                  <input value={form.condition_value} onChange={e => set("condition_value", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="25" />
                </div>
              </div>

              {/* Action / Consequence */}
              <div className="space-y-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide">Consequence</label>
                <div className="grid grid-cols-1 gap-2">
                  {ACTION_TYPES.map(at => (
                    <label key={at.value}
                      className={`flex items-start gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${form.action_type === at.value ? "border-blue-400 bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`}>
                      <input type="radio" name="action_type" value={at.value}
                        checked={form.action_type === at.value}
                        onChange={() => { set("action_type", at.value); if (!at.hasValue) set("action_value", null); }}
                        className="mt-0.5 accent-blue-600 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-800">{at.label}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{at.description}</p>
                      </div>
                    </label>
                  ))}
                </div>
                {ACTION_TYPES.find(a => a.value === form.action_type)?.hasValue && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {ACTION_TYPES.find(a => a.value === form.action_type)?.valueLabel}
                    </label>
                    <input type="number" value={form.action_value ?? ""} onChange={e => set("action_value", parseFloat(e.target.value))}
                      className="w-32 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="e.g. 15" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Custom Message (shown to user when rule fires)</label>
                  <input value={form.action_message || ""} onChange={e => set("action_message", e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="Optional — e.g., 'Margin below floor. Finance Director sign-off required.'" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Requires Approval From</label>
                <select value={form.requires_approval_from} onChange={e => set("requires_approval_from", e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none">
                  {APPROVERS.map(a => <option key={a}>{a}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">Applies to Segments (leave empty = all)</label>
                <div className="flex flex-wrap gap-2">
                  {SEGMENTS.map(s => (
                    <button key={s} type="button" onClick={() => toggleSegment(s)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${(form.applies_to_segments || []).includes(s) ? "text-white border-transparent" : "text-gray-600 border-gray-200 hover:border-gray-400"}`}
                      style={(form.applies_to_segments || []).includes(s) ? { background: NAVY } : {}}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-2">Applies to Product Families (leave empty = all)</label>
                <div className="flex flex-wrap gap-2">
                  {FAMILIES.map(f => (
                    <button key={f} type="button" onClick={() => toggleFamily(f)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${(form.applies_to_families || []).includes(f) ? "text-white border-transparent" : "text-gray-600 border-gray-200 hover:border-gray-400"}`}
                      style={(form.applies_to_families || []).includes(f) ? { background: MAGENTA } : {}}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 px-6 py-4 border-t border-gray-100">
              <button onClick={() => setShowForm(false)} className="flex-1 text-sm font-medium py-2 border border-gray-200 rounded-lg text-gray-500">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving || !form.name}
                className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold text-white py-2 rounded-lg disabled:opacity-40"
                style={{ background: MAGENTA }}>
                <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save Rule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}