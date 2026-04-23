// controllers/financeDashboardController.js
// A+ Finance Intelligence System — Analytics, Insights, Reports, Audit

const { FinanceEntry, Budget } = require("../models/FinanceEntry");
const FinanceAuditLog = require("../models/FinanceAuditLog");
const Order = require("../models/Order");
const { generateInsights, pctChange } = require("../services/financeInsightService");
const { generateFinancePdf } = require("../services/financePdfService");

// ─────────────────────────────────────────────────────────────
// DATE RANGE HELPERS
// ─────────────────────────────────────────────────────────────

const getDateRange = (period, startDate, endDate) => {
  const now = new Date();
  let start, end;

  switch (period) {
    case "today":
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      break;
    case "7d":
      start = new Date(now); start.setDate(now.getDate() - 6); start.setHours(0, 0, 0, 0);
      end = new Date(now); end.setHours(23, 59, 59, 999);
      break;
    case "30d":
      start = new Date(now); start.setDate(now.getDate() - 29); start.setHours(0, 0, 0, 0);
      end = new Date(now); end.setHours(23, 59, 59, 999);
      break;
    case "this_month": {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      break;
    }
    case "this_year":
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
      break;
    case "custom":
      if (!startDate || !endDate) throw new Error("startDate and endDate required for custom range");
      start = new Date(startDate); start.setHours(0, 0, 0, 0);
      end = new Date(endDate); end.setHours(23, 59, 59, 999);
      if (start > end) throw new Error("startDate must not be after endDate");
      break;
    default: // this_month
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  }

  return { start, end };
};

/**
 * Get previous period of the same duration as current
 */
const getPreviousPeriod = (start, end) => {
  const duration = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - duration);
  return { start: prevStart, end: prevEnd };
};

// ─────────────────────────────────────────────────────────────
// SHARED DATA FETCHER
// ─────────────────────────────────────────────────────────────

const fetchPeriodData = async (start, end) => {
  const [orders, entries, budget] = await Promise.all([
    Order.find({ createdAt: { $gte: start, $lte: end } }).lean(),
    FinanceEntry.find({ date: { $gte: start, $lte: end } }).lean(),
    Budget.findOne({ month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}` }).lean(),
  ]);

  // Revenue from paid/delivered orders
  const paidOrders = orders.filter((o) =>
    ["Paid", "Completed"].includes(o.paymentStatus) &&
    ["Delivered", "Shipped", "Out for Delivery", "Processing", "Confirmed"].includes(o.orderStatus)
  );
  const refundedOrders = orders.filter((o) => o.paymentStatus === "Refunded");
  const cancelledOrders = orders.filter((o) => o.orderStatus === "Cancelled");

  const orderRevenue = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
  const refundLoss = refundedOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);

  // Manual entries
  const manualIncome = entries.filter((e) => e.type === "Income").reduce((s, e) => s + e.amount, 0);
  const manualExpenses = entries.filter((e) => e.type === "Expense").reduce((s, e) => s + e.amount, 0);
  const manualRefunds = entries.filter((e) => e.type === "Refund").reduce((s, e) => s + e.amount, 0);

  const totalRevenue = orderRevenue + manualIncome;
  const totalExpenses = manualExpenses;
  const totalRefundLoss = refundLoss + manualRefunds;
  const netProfit = totalRevenue - totalExpenses - totalRefundLoss;

  // Product-level aggregation from order items
  const productMap = {};
  for (const order of paidOrders) {
    for (const item of (order.items || [])) {
      const key = item.productName || "Unknown";
      if (!productMap[key]) productMap[key] = { name: key, revenue: 0, qty: 0, refunds: 0 };
      productMap[key].revenue += (item.price || 0) * (item.quantity || 1);
      productMap[key].qty += item.quantity || 1;
    }
  }
  for (const order of refundedOrders) {
    for (const item of (order.items || [])) {
      const key = item.productName || "Unknown";
      if (!productMap[key]) productMap[key] = { name: key, revenue: 0, qty: 0, refunds: 0 };
      productMap[key].refunds += (item.price || 0) * (item.quantity || 1);
    }
  }
  const products = Object.values(productMap).sort((a, b) => b.revenue - a.revenue);

  // Expense by category
  const catMap = {};
  for (const e of entries.filter((e) => e.type === "Expense")) {
    const cat = e.category || "Miscellaneous";
    catMap[cat] = (catMap[cat] || 0) + e.amount;
  }
  const expenseByCategory = Object.entries(catMap)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  // Payment method analytics
  const paymentMap = {};
  for (const o of orders) {
    const method = o.paymentMethod || "Unknown";
    if (!paymentMap[method]) paymentMap[method] = { method, count: 0, revenue: 0, refunds: 0 };
    if (["Paid", "Completed"].includes(o.paymentStatus)) {
      paymentMap[method].count++;
      paymentMap[method].revenue += o.totalAmount || 0;
    }
    if (o.paymentStatus === "Refunded") {
      paymentMap[method].refunds += o.totalAmount || 0;
    }
  }
  const paymentMethods = Object.values(paymentMap).sort((a, b) => b.revenue - a.revenue);

  const topProduct = products[0] || null;
  const bottomProduct = products.length > 1 ? products[products.length - 1] : null;
  const largestExpenseCategory = expenseByCategory[0] || null;
  const topPaymentMethod = paymentMethods[0] || null;
  const mostRefundedProduct = Object.values(productMap)
    .filter((p) => p.refunds > 0)
    .sort((a, b) => b.refunds - a.refunds)[0] || null;

  // Budget alerts
  const budgetAmount = budget?.budgetAmount || 0;
  const budgetUsedPct = budgetAmount > 0 ? Math.round((totalExpenses / budgetAmount) * 100) : 0;

  return {
    // Aggregates
    totalRevenue,
    totalExpenses,
    netProfit,
    refundLoss: totalRefundLoss,
    orderRevenue,
    manualIncome,
    manualExpenses,
    totalOrders: orders.length,
    paidOrders: paidOrders.length,
    refundedOrders: refundedOrders.length,
    cancelledOrders: cancelledOrders.length,
    refundRate: orders.length > 0 ? +((refundedOrders.length / orders.length) * 100).toFixed(1) : 0,
    // Products
    products,
    topProducts: products.slice(0, 10),
    topProduct,
    bottomProduct,
    mostRefundedProduct,
    // Categories
    expenseByCategory,
    largestExpenseCategory,
    // Payments
    paymentMethods,
    topPaymentMethod,
    // Budget
    budget,
    budgetAmount,
    budgetUsedPct,
    // Entries/orders raw for caller
    _entries: entries,
    _orders: orders,
    _paidOrders: paidOrders,
    _refundedOrders: refundedOrders,
  };
};

// ─────────────────────────────────────────────────────────────
// MASTER DASHBOARD
// GET /api/finance/dashboard?period=30d
// ─────────────────────────────────────────────────────────────

const getDashboard = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);
    const prev = getPreviousPeriod(start, end);

    const [current, previous, monthlyTrend] = await Promise.all([
      fetchPeriodData(start, end),
      fetchPeriodData(prev.start, prev.end),
      // Monthly trend (last 12 months)
      Order.aggregate([
        { $match: { createdAt: { $gte: new Date(new Date().setFullYear(new Date().getFullYear() - 1)) }, paymentStatus: { $in: ["Paid", "Completed"] } } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            revenue: { $sum: "$totalAmount" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
        {
          $project: {
            _id: 0,
            month: {
              $concat: [
                { $arrayElemAt: [["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "$_id.month"] },
                " ", { $toString: "$_id.year" },
              ],
            },
            revenue: 1,
            orders: 1,
          },
        },
      ]),
    ]);

    // Merge manual expenses into monthly trend
    const expensesByMonth = await FinanceEntry.aggregate([
      { $match: { type: "Expense", date: { $gte: new Date(new Date().setFullYear(new Date().getFullYear() - 1)) } } },
      { $group: { _id: { year: { $year: "$date" }, month: { $month: "$date" } }, expenses: { $sum: "$amount" } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      {
        $project: {
          _id: 0,
          month: {
            $concat: [
              { $arrayElemAt: [["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "$_id.month"] },
              " ", { $toString: "$_id.year" },
            ],
          },
          expenses: 1,
        },
      },
    ]);

    // Merge into trend
    const expMap = {};
    expensesByMonth.forEach((e) => { expMap[e.month] = e.expenses; });
    const mergedTrend = monthlyTrend.map((t) => ({
      ...t,
      expenses: expMap[t.month] || 0,
      profit: t.revenue - (expMap[t.month] || 0),
    }));

    // Growth indicators
    const revenueGrowth = pctChange(current.totalRevenue, previous.totalRevenue);
    const expenseGrowth = pctChange(current.totalExpenses, previous.totalExpenses);
    const orderGrowth = pctChange(current.totalOrders, previous.totalOrders);
    const profitGrowth = pctChange(current.netProfit, previous.netProfit);

    res.json({
      period: { label: period, start: start.toISOString(), end: end.toISOString() },
      kpi: {
        totalRevenue: current.totalRevenue,
        totalExpenses: current.totalExpenses,
        netProfit: current.netProfit,
        refundLoss: current.refundLoss,
        totalOrders: current.totalOrders,
        paidOrders: current.paidOrders,
        refundedOrders: current.refundedOrders,
        refundRate: current.refundRate,
        revenueGrowth,
        expenseGrowth,
        orderGrowth,
        profitGrowth,
      },
      budget: {
        budgetAmount: current.budgetAmount,
        usedPercent: current.budgetUsedPct,
        remaining: Math.max(0, current.budgetAmount - current.totalExpenses),
        overspent: Math.max(0, current.totalExpenses - current.budgetAmount),
        level:
          current.budgetUsedPct >= 100 ? "exceeded" :
          current.budgetUsedPct >= 80 ? "warning" :
          current.budgetUsedPct >= 60 ? "caution" : "healthy",
        targetProfit: current.budget?.targetProfit || 0,
        profitAchieved: current.netProfit >= (current.budget?.targetProfit || 0),
      },
      monthlyTrend: mergedTrend,
      products: {
        top: current.topProducts,
        topProduct: current.topProduct,
        bottomProduct: current.bottomProduct,
        mostRefunded: current.mostRefundedProduct,
      },
      expenseByCategory: current.expenseByCategory,
      paymentMethods: current.paymentMethods,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to load dashboard", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// SMART INSIGHTS
// GET /api/finance/insights?period=30d
// ─────────────────────────────────────────────────────────────

const getInsights = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);
    const prev = getPreviousPeriod(start, end);

    const [current, previous] = await Promise.all([
      fetchPeriodData(start, end),
      fetchPeriodData(prev.start, prev.end),
    ]);

    const result = generateInsights({ current, previous });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to generate insights", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// BUDGET ALERTS
// GET /api/finance/budget-alerts?month=2026-04
// ─────────────────────────────────────────────────────────────

const getBudgetAlerts = async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const [year, mon] = month.split("-").map(Number);
    const start = new Date(year, mon - 1, 1);
    const end = new Date(year, mon, 0, 23, 59, 59);

    const [budget, entries, orders] = await Promise.all([
      Budget.findOne({ month }).lean(),
      FinanceEntry.find({ type: "Expense", date: { $gte: start, $lte: end } }).lean(),
      Order.find({ createdAt: { $gte: start, $lte: end }, paymentStatus: { $in: ["Paid", "Completed"] } }).lean(),
    ]);

    const totalExpenses = entries.reduce((s, e) => s + e.amount, 0);
    const totalRevenue = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const budgetAmount = budget?.budgetAmount || 0;
    const usedPercent = budgetAmount > 0 ? Math.round((totalExpenses / budgetAmount) * 100) : 0;

    const level =
      usedPercent >= 100 ? "exceeded" :
      usedPercent >= 80 ? "warning" :
      usedPercent >= 60 ? "caution" : "healthy";

    const alerts = [];
    if (budgetAmount > 0) {
      if (usedPercent >= 100) {
        alerts.push({
          level: "exceeded",
          message: `Monthly expense budget exceeded by Rs. ${(totalExpenses - budgetAmount).toLocaleString("en-LK", { minimumFractionDigits: 2 })}`,
        });
      } else if (usedPercent >= 80) {
        alerts.push({
          level: "warning",
          message: `Expense budget reached ${usedPercent}% — only Rs. ${(budgetAmount - totalExpenses).toLocaleString("en-LK", { minimumFractionDigits: 2 })} remaining`,
        });
      } else if (usedPercent >= 60) {
        alerts.push({
          level: "caution",
          message: `Expense budget at ${usedPercent}% — monitoring recommended`,
        });
      }
    }

    // Category-level alerts
    const categoryAlerts = [];
    if (Array.isArray(budget?.categoryBudgets)) {
      const catMap = {};
      entries.forEach((e) => {
        const c = e.category || "Miscellaneous";
        catMap[c] = (catMap[c] || 0) + e.amount;
      });
      for (const cb of budget.categoryBudgets) {
        const spent = catMap[cb.category] || 0;
        const pct = cb.amount > 0 ? Math.round((spent / cb.amount) * 100) : 0;
        if (pct >= 80) {
          categoryAlerts.push({
            category: cb.category,
            spent,
            budget: cb.amount,
            usedPercent: pct,
            level: pct >= 100 ? "exceeded" : "warning",
            message: pct >= 100
              ? `${cb.category} budget exceeded (${pct}%)`
              : `${cb.category} budget at ${pct}%`,
          });
        }
      }
    }

    res.json({
      month,
      budgetAmount,
      totalExpenses,
      totalRevenue,
      usedPercent,
      remaining: Math.max(0, budgetAmount - totalExpenses),
      overspent: Math.max(0, totalExpenses - budgetAmount),
      level,
      alerts,
      categoryAlerts,
      targetProfit: budget?.targetProfit || 0,
      netProfit: totalRevenue - totalExpenses,
      profitAchieved: (totalRevenue - totalExpenses) >= (budget?.targetProfit || 0),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get budget alerts", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PRODUCT PERFORMANCE
// GET /api/finance/product-performance?period=30d
// ─────────────────────────────────────────────────────────────

const getProductPerformance = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);
    const data = await fetchPeriodData(start, end);

    res.json({
      period: { start: start.toISOString(), end: end.toISOString() },
      topProducts: data.topProducts,
      bottomProducts: data.products.slice(-5).reverse(),
      mostRefunded: data.mostRefundedProduct,
      totalRevenue: data.totalRevenue,
      summary: {
        uniqueProducts: data.products.length,
        totalUnitsSold: data.products.reduce((s, p) => s + p.qty, 0),
        totalRefundLoss: data.refundLoss,
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get product performance", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// REFUND ANALYSIS
// GET /api/finance/refund-analysis?period=30d
// ─────────────────────────────────────────────────────────────

const getRefundAnalysis = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);

    const [orders, refundEntries] = await Promise.all([
      Order.find({ createdAt: { $gte: start, $lte: end } }).lean(),
      FinanceEntry.find({ type: "Refund", date: { $gte: start, $lte: end } }).lean(),
    ]);

    const refundedOrders = orders.filter((o) => o.paymentStatus === "Refunded");
    const cancelledOrders = orders.filter((o) => o.orderStatus === "Cancelled");
    const totalRefundValue = refundedOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const manualRefunds = refundEntries.reduce((s, e) => s + e.amount, 0);
    const totalRefundLoss = totalRefundValue + manualRefunds;

    // Product-level refund breakdown
    const refundProductMap = {};
    for (const o of refundedOrders) {
      for (const item of (o.items || [])) {
        const key = item.productName || "Unknown";
        if (!refundProductMap[key]) refundProductMap[key] = { name: key, count: 0, value: 0 };
        refundProductMap[key].count++;
        refundProductMap[key].value += (item.price || 0) * (item.quantity || 1);
      }
    }
    const refundByProduct = Object.values(refundProductMap).sort((a, b) => b.value - a.value);

    // Payment method refund breakdown
    const refundPayMap = {};
    for (const o of refundedOrders) {
      const method = o.paymentMethod || "Unknown";
      if (!refundPayMap[method]) refundPayMap[method] = { method, count: 0, value: 0 };
      refundPayMap[method].count++;
      refundPayMap[method].value += o.totalAmount || 0;
    }

    res.json({
      period: { start: start.toISOString(), end: end.toISOString() },
      totalOrders: orders.length,
      refundedOrders: refundedOrders.length,
      cancelledOrders: cancelledOrders.length,
      refundRate: orders.length > 0 ? +((refundedOrders.length / orders.length) * 100).toFixed(1) : 0,
      totalRefundLoss,
      orderRefundLoss: totalRefundValue,
      manualRefunds,
      mostRefundedProduct: refundByProduct[0] || null,
      refundByProduct: refundByProduct.slice(0, 10),
      refundByPaymentMethod: Object.values(refundPayMap),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get refund analysis", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PAYMENT METHOD ANALYTICS
// GET /api/finance/payment-analytics?period=30d
// ─────────────────────────────────────────────────────────────

const getPaymentAnalytics = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);
    const data = await fetchPeriodData(start, end);

    res.json({
      period: { start: start.toISOString(), end: end.toISOString() },
      breakdown: data.paymentMethods,
      topMethod: data.topPaymentMethod,
      totalTransactions: data.paidOrders,
      totalRevenue: data.totalRevenue,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get payment analytics", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// EXPENSE CATEGORIES
// GET /api/finance/expense-categories?period=30d
// ─────────────────────────────────────────────────────────────

const getExpenseCategories = async (req, res) => {
  try {
    const { period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);

    const entries = await FinanceEntry.find({ type: "Expense", date: { $gte: start, $lte: end } }).lean();
    const catMap = {};
    for (const e of entries) {
      const c = e.category || "Miscellaneous";
      if (!catMap[c]) catMap[c] = { category: c, total: 0, count: 0 };
      catMap[c].total += e.amount;
      catMap[c].count++;
    }
    const categories = Object.values(catMap).sort((a, b) => b.total - a.total);
    const totalExpenses = categories.reduce((s, c) => s + c.total, 0);

    res.json({
      categories: categories.map((c) => ({
        ...c,
        percentage: totalExpenses > 0 ? +((c.total / totalExpenses) * 100).toFixed(1) : 0,
      })),
      totalExpenses,
      largest: categories[0] || null,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to get expense categories", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// AUDIT TRAIL
// GET /api/finance/audit?page=1&limit=20
// ─────────────────────────────────────────────────────────────

const getAuditLog = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      FinanceAuditLog.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(skip)
        .lean(),
      FinanceAuditLog.countDocuments(),
    ]);

    res.json({
      data: logs,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch audit log", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// PDF EXPORT
// GET /api/finance/export?type=monthly&period=this_month
// ─────────────────────────────────────────────────────────────

const exportReport = async (req, res) => {
  try {
    const { type = "monthly", period = "this_month", startDate, endDate } = req.query;
    const { start, end } = getDateRange(period, startDate, endDate);

    const data = await fetchPeriodData(start, end);

    // Merge monthly trend
    const monthlyTrend = await Order.aggregate([
      { $match: { createdAt: { $gte: new Date(new Date().setFullYear(new Date().getFullYear() - 1)), paymentStatus: { $in: ["Paid", "Completed"] } } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, revenue: { $sum: "$totalAmount" }, orders: { $sum: 1 } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $project: { _id: 0, month: { $concat: [{ $arrayElemAt: [["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "$_id.month"] }, " ", { $toString: "$_id.year" }] }, revenue: 1, orders: 1 } },
    ]);

    const periodLabel = `${start.toLocaleDateString("en-LK")} – ${end.toLocaleDateString("en-LK")}`;
    const fileName = `swag-finance-${type}-${Date.now()}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

    // Log the export action
    FinanceAuditLog.create({
      action: "export",
      entityType: "Report",
      performedBy: req.user?.email || "admin",
      note: `Exported ${type} report for ${periodLabel}`,
    }).catch(() => {});

    generateFinancePdf({ ...data, monthlyTrend }, type, periodLabel, res);
  } catch (err) {
    res.status(500).json({ error: "Failed to generate PDF report", details: err.message });
  }
};

module.exports = {
  getDashboard,
  getInsights,
  getBudgetAlerts,
  getProductPerformance,
  getRefundAnalysis,
  getPaymentAnalytics,
  getExpenseCategories,
  getAuditLog,
  exportReport,
};
