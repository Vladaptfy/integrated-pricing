/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import ActionCenter from './pages/ActionCenter';
import ApprovalsQueue from './pages/ApprovalsQueue';
import AuditTrail from './pages/AuditTrail';
import BusinessRules from './pages/BusinessRules';
import Dashboard from './pages/Dashboard';
import DiscountEffectiveness from './pages/DiscountEffectiveness';
import DiscountOpportunities from './pages/DiscountOpportunities';
import ExceptionManagement from './pages/ExceptionManagement';
import MarketIntelligence from './pages/MarketIntelligence';
import PriceGuidance from './pages/PriceGuidance';
import PriceList from './pages/PriceList';
import PriceUpdates from './pages/PriceUpdates';
import PriceWaterfall from './pages/PriceWaterfall';
import PricingCoherence from './pages/PricingCoherence';
import PricingSimulation from './pages/PricingSimulation';
import PromotionEffectiveness from './pages/PromotionEffectiveness';
import Proposals from './pages/Proposals';
import ReportsExports from './pages/ReportsExports';
import SegmentationStrategy from './pages/SegmentationStrategy';
import ValueTracking from './pages/ValueTracking';
import __Layout from './Layout.jsx';


export const PAGES = {
    "ActionCenter": ActionCenter,
    "ApprovalsQueue": ApprovalsQueue,
    "AuditTrail": AuditTrail,
    "BusinessRules": BusinessRules,
    "Dashboard": Dashboard,
    "DiscountEffectiveness": DiscountEffectiveness,
    "DiscountOpportunities": DiscountOpportunities,
    "ExceptionManagement": ExceptionManagement,
    "MarketIntelligence": MarketIntelligence,
    "PriceGuidance": PriceGuidance,
    "PriceList": PriceList,
    "PriceUpdates": PriceUpdates,
    "PriceWaterfall": PriceWaterfall,
    "PricingCoherence": PricingCoherence,
    "PricingSimulation": PricingSimulation,
    "PromotionEffectiveness": PromotionEffectiveness,
    "Proposals": Proposals,
    "ReportsExports": ReportsExports,
    "SegmentationStrategy": SegmentationStrategy,
    "ValueTracking": ValueTracking,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};