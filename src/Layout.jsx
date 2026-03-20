import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  LayoutDashboard, List, FileText, Shield, Clock,
  ChevronRight, LogOut, Menu, TrendingUp, Calculator,
  Percent, Sparkles, Target, Zap, Compass, CheckSquare,
  Layers, LayoutGrid, Award, AlertOctagon,
  Search, Download, BarChart2, Users, Package
} from "lucide-react";
import { base44 } from "@/api/base44Client";

const NAV_SECTIONS = [
  {
    label: null,
    items: [
      { label: "Dashboard",     icon: LayoutDashboard, page: "Dashboard" },
      { label: "Action Center", icon: Zap,             page: "ActionCenter", badge: "actions" },
    ],
  },
  {
    label: "Pricing Execution",
    items: [
      { label: "Price List",      icon: List,        page: "PriceList" },
      { label: "Price Guidance",  icon: Compass,     page: "PriceGuidance" },
      { label: "Proposals",       icon: FileText,    page: "Proposals", badge: "approvals" },
      { label: "Approvals Queue", icon: CheckSquare, page: "ApprovalsQueue" },
    ],
  },
  {
    label: "Analytics",
    items: [
      { label: "Opportunities",    icon: Target,      page: "DiscountOpportunities" },
      { label: "Discount Analysis",icon: Percent,     page: "DiscountEffectiveness" },
      { label: "Promotions",       icon: Sparkles,    page: "PromotionEffectiveness" },
      { label: "Price Waterfall",  icon: Layers,      page: "PriceWaterfall" },
      { label: "Customer Analytics",  icon: Users,        page: "SegmentationStrategy" },
      { label: "Product Portfolio",   icon: Package,      page: "ProductPortfolioPricing" },
      { label: "Price History",       icon: Award,        page: "ValueTracking" },
    ],
  },
  {
    label: "Governance",
    items: [
      { label: "Business Rules",    icon: Shield,       page: "BusinessRules" },
      { label: "Coherence Checker", icon: Search,       page: "PricingCoherence" },
      { label: "Exception Mgmt",    icon: AlertOctagon, page: "ExceptionManagement" },
      { label: "Audit Trail",       icon: Clock,        page: "AuditTrail" },
    ],
  },
  {
    label: "Modeling",
    items: [
      { label: "Simulation", icon: Calculator, page: "PricingSimulation" },
      { label: "Reports",    icon: Download,   page: "ReportsExports" },
    ],
  },
];

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [actionsCount, setActionsCount] = useState(0);
  const [wave, setWave] = useState(1);

  const WAVE1_HIDDEN = ["DiscountOpportunities", "DiscountEffectiveness", "PromotionEffectiveness", "PriceWaterfall", "SegmentationStrategy", "MarketIntelligence", "ReportsExports", "PriceGuidance"];
  const WAVE3_ONLY = ["DiscountOpportunities", "PriceGuidance"];

  const isPageVisible = (page) => {
    if (wave === 1) return !WAVE1_HIDDEN.includes(page);
    if (wave === 2) return !WAVE3_ONLY.includes(page);
    return true;
  };

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    base44.entities.Proposal.filter({ status: "Under Review" })
      .then(data => {
        setPendingCount(data.length);
        setActionsCount(data.length);
      })
      .catch(() => {});
  }, []);

  const getBadgeCount = (badge) => {
    if (badge === "approvals") return pendingCount;
    if (badge === "actions") return actionsCount;
    return 0;
  };

  return (
    <div className="flex h-screen bg-gray-50 font-sans overflow-hidden">
      <style>{`
        :root {
          --nutreco-navy: #104a85;
          --nutreco-navy-light: #1a6abf;
          --nutreco-magenta: #c70d6d;
          --nutreco-lime: #becd34;
        }
        .sidebar-nav-item { transition: all 0.15s ease; }
        .sidebar-nav-item:hover { background: rgba(190,205,52,0.12); }
        .sidebar-nav-item.active { background: var(--nutreco-magenta); }
        aside nav::-webkit-scrollbar { width: 3px; }
        aside nav::-webkit-scrollbar-track { background: transparent; }
        aside nav::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 999px; }
        aside nav::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.3); }
      `}</style>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fixed lg:static inset-y-0 left-0 z-30 w-56 flex flex-col transition-transform duration-300 ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
        style={{ background: "var(--nutreco-navy)" }}>

        {/* Logo */}
        <div className="px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 font-black text-white text-base" style={{ background: "var(--nutreco-magenta)" }}>
              N
            </div>
            <div>
              <div className="text-white font-bold text-sm leading-tight">NUTRECO</div>
              <div className="text-white/40 text-xs">Integrated Pricing Hub</div>
            </div>
          </div>
        </div>

        {/* Wave toggle */}
        <div className="px-3 py-2 border-b border-white/10">
          <div className="flex items-center rounded-lg overflow-hidden text-xs font-semibold" style={{ background: "rgba(255,255,255,0.08)" }}>
            <button onClick={() => setWave(1)}
              className="flex-1 py-1.5 text-center transition-colors"
              style={wave === 1 ? { background: "#becd34", color: "#104a85" } : { color: "rgba(255,255,255,0.45)" }}>
              Wave 1
            </button>
            <button onClick={() => setWave(2)}
              className="flex-1 py-1.5 text-center transition-colors"
              style={wave === 2 ? { background: "#becd34", color: "#104a85" } : { color: "rgba(255,255,255,0.45)" }}>
              Wave 2
            </button>
            <button onClick={() => setWave(3)}
              className="flex-1 py-1.5 text-center transition-colors"
              style={wave === 3 ? { background: "#becd34", color: "#104a85" } : { color: "rgba(255,255,255,0.45)" }}>
              Wave 3
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2.5 py-3 space-y-3 overflow-y-auto">
          {NAV_SECTIONS.map((section, si) => (
            <div key={si}>
              {section.label && section.items.some(({ page }) => isPageVisible(page)) && (
                <p className="text-white/30 text-xs font-semibold uppercase tracking-widest px-2.5 mb-1">
                  {section.label}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.filter(({ page }) => isPageVisible(page)).map(({ label, icon: Icon, page, badge }) => {
                  const isActive = currentPageName === page;
                  const badgeCount = badge ? getBadgeCount(badge) : 0;
                  return (
                    <Link
                      key={page}
                      to={createPageUrl(page)}
                      onClick={() => setSidebarOpen(false)}
                      className={`sidebar-nav-item flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium ${isActive ? "active text-white" : "text-white/65 hover:text-white"}`}
                      style={isActive ? { borderLeft: "3px solid #becd34", paddingLeft: "7px" } : {}}
                    >
                      <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="flex-1 truncate">{label}</span>
                      {badgeCount > 0 && (
                        <span className="text-xs font-bold px-1.5 py-0.5 rounded-full text-white min-w-4 text-center" style={{ background: "var(--nutreco-magenta)" }}>
                          {badgeCount}
                        </span>
                      )}
                      {isActive && <ChevronRight className="w-3 h-3 opacity-50 flex-shrink-0" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="px-2.5 py-3 border-t border-white/10">
          {user && (
            <div className="flex items-center gap-2.5 px-2.5 py-2 mb-1">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                style={{ background: "var(--nutreco-magenta)" }}>
                {user.full_name?.charAt(0) || "U"}
              </div>
              <div className="min-w-0">
                <div className="text-white text-xs font-semibold truncate">{user.full_name}</div>
                <div className="text-white/40 text-xs capitalize">{user.role || "user"}</div>
              </div>
            </div>
          )}
          <button
            onClick={() => base44.auth.logout()}
            className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-white/40 hover:text-white text-xs sidebar-nav-item">
            <LogOut className="w-3.5 h-3.5" /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-white border-b">
          <button onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5 text-gray-600" />
          </button>
          <span className="font-semibold text-sm" style={{ color: "var(--nutreco-navy)" }}>Integrated Pricing Hub</span>
        </div>
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}