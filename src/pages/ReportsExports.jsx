import { Download, FileText, BarChart2, Shield, Award, CheckSquare, TrendingUp, Clock } from "lucide-react";

const NAVY = "#104a85";
const MAGENTA = "#c70d6d";
const LIME = "#becd34";
const AMBER = "#d97706";

const REPORTS = [
  {
    category: "Executive",
    items: [
      { title: "Monthly Pricing Performance",  desc: "KPIs, margin trends, discount compliance, top opportunities",         icon: BarChart2, color: NAVY,    format: "PDF", pages: 6 },
      { title: "Executive One-Page Summary",   desc: "Single-page commercial health snapshot for leadership",               icon: TrendingUp,color: MAGENTA, format: "PDF", pages: 1 },
      { title: "QBR Commercial Pack",          desc: "Quarterly business review pricing deck with waterfall analysis",      icon: FileText,  color: AMBER,   format: "PPTX",pages: 12 },
    ]
  },
  {
    category: "Governance",
    items: [
      { title: "Compliance Report",           desc: "Discount compliance by segment, region, and product family",          icon: Shield,    color: NAVY,    format: "PDF", pages: 4 },
      { title: "Approval Activity Report",    desc: "All proposals submitted, approved, rejected in selected period",      icon: CheckSquare,color: "#059669",format: "Excel",pages: null },
      { title: "Exception Register Export",   desc: "Active and expired pricing exceptions with value at risk",            icon: Clock,     color: MAGENTA, format: "Excel",pages: null },
      { title: "Rule Breach Audit Report",    desc: "Business rule breaches with customer, product, and financial impact", icon: Shield,    color: AMBER,   format: "PDF", pages: 3 },
    ]
  },
  {
    category: "Analytics",
    items: [
      { title: "Margin Leakage Analysis",     desc: "Waterfall decomposition of list-to-pocket margin by customer",       icon: TrendingUp,color: MAGENTA, format: "Excel",pages: null },
      { title: "Discount Effectiveness",      desc: "Band analysis, regression data, outlier accounts",                   icon: BarChart2, color: NAVY,    format: "Excel",pages: null },
      { title: "Promotion Performance",       desc: "Full post-event evaluation for completed promotions",                 icon: Award,     color: LIME.replace("becd34","7c9c00") ? "#7c9c00" : LIME, format: "PDF", pages: 5 },
      { title: "Value Tracking Report",       desc: "Expected vs realized for all pricing initiatives",                   icon: Award,     color: "#059669",format: "PDF", pages: 4 },
    ]
  },
  {
    category: "Operational",
    items: [
      { title: "Price List Export",           desc: "Full active price list with margin, discount, and status",            icon: FileText,  color: NAVY,    format: "Excel",pages: null },
      { title: "Expiring Prices Alert",       desc: "Prices expiring within 30/60/90 days requiring renewal action",      icon: Clock,     color: AMBER,   format: "Excel",pages: null },
      { title: "Proposal Pipeline Export",    desc: "All proposals in workflow with status and financial impact",         icon: CheckSquare,color: NAVY,    format: "Excel",pages: null },
    ]
  },
];

export default function ReportsExports() {
  return (
    <div className="p-6 max-w-screen-xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ background: NAVY }}>Modeling</span>
        </div>
        <h1 className="text-2xl font-bold" style={{ color: NAVY }}>Reports & Exports</h1>
        <p className="text-sm text-gray-400 mt-0.5">Business-ready reports · compliance packs · data exports</p>
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Reports Available", value: REPORTS.reduce((s,c)=>s+c.items.length,0), sub: "Across 4 categories" },
          { label: "Last Generated",    value: "Today",    sub: "Monthly Performance Pack" },
          { label: "Scheduled Reports", value: 3,          sub: "Monthly auto-delivery" },
          { label: "Export Formats",    value: "PDF, Excel, PPTX", sub: "All available" },
        ].map(({ label, value, sub }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-400 mb-1">{label}</p>
            <p className="text-lg font-bold text-gray-800">{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Report categories */}
      {REPORTS.map(cat => (
        <div key={cat.category}>
          <h2 className="text-sm font-bold text-gray-600 uppercase tracking-wide mb-3">{cat.category} Reports</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cat.items.map(report => {
              const Icon = report.icon;
              return (
                <div key={report.title} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex flex-col gap-4 hover:shadow-md transition-shadow">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl flex-shrink-0" style={{ background: report.color + "18" }}>
                      <Icon className="w-5 h-5" style={{ color: report.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-800">{report.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">{report.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-auto">
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">{report.format}</span>
                      {report.pages && <span className="text-xs text-gray-400">{report.pages} pages</span>}
                    </div>
                    <button className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: NAVY }}>
                      <Download className="w-3.5 h-3.5" /> Generate
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}