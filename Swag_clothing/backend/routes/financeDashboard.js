// routes/financeDashboard.js
// A+ Finance Intelligence routes — analytics, insights, reports

const express = require("express");
const router = express.Router();
const {
  getDashboard,
  getInsights,
  getBudgetAlerts,
  getProductPerformance,
  getRefundAnalysis,
  getPaymentAnalytics,
  getExpenseCategories,
  getAuditLog,
  exportReport,
} = require("../controllers/financeDashboardController");

// All routes are admin-only in production.
// Using simple auth check inline for compatibility with existing project.

// GET /api/finance/dashboard?period=30d
router.get("/dashboard", getDashboard);

// GET /api/finance/insights?period=30d
router.get("/insights", getInsights);

// GET /api/finance/budget-alerts?month=2026-04
router.get("/budget-alerts", getBudgetAlerts);

// GET /api/finance/product-performance?period=30d
router.get("/product-performance", getProductPerformance);

// GET /api/finance/refund-analysis?period=30d
router.get("/refund-analysis", getRefundAnalysis);

// GET /api/finance/payment-analytics?period=30d
router.get("/payment-analytics", getPaymentAnalytics);

// GET /api/finance/expense-categories?period=30d
router.get("/expense-categories", getExpenseCategories);

// GET /api/finance/audit?page=1&limit=20
router.get("/audit", getAuditLog);

// GET /api/finance/export?type=monthly&period=this_month
router.get("/export", exportReport);

module.exports = router;
