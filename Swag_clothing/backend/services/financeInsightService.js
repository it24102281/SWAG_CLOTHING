// services/financeInsightService.js
// Smart Insight Engine – generates real data-driven finance insights
// Architecture: pure functions, easy to extend by adding to INSIGHT_GENERATORS

/**
 * Format currency
 */
const fmt = (n) => `Rs. ${Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Safe percent change: ((new - old) / old) * 100
 */
const pctChange = (current, previous) => {
  if (!previous || previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

/**
 * Each generator receives { current, previous, orders, entries, budget }
 * and returns null (no insight) or { id, severity, icon, message }
 */
const INSIGHT_GENERATORS = [
  // 1. Revenue trend
  ({ current, previous }) => {
    const pct = pctChange(current.totalRevenue, previous.totalRevenue);
    if (pct === 0) return null;
    const dir = pct > 0 ? "increased" : "decreased";
    const severity = pct > 0 ? "positive" : "negative";
    const icon = pct > 0 ? "📈" : "📉";
    return {
      id: "revenue_trend",
      severity,
      icon,
      message: `Revenue ${dir} by ${Math.abs(pct)}% compared to the previous period (${fmt(previous.totalRevenue)} → ${fmt(current.totalRevenue)})`,
    };
  },

  // 2. Profit margin
  ({ current, previous }) => {
    const currMargin = current.totalRevenue > 0 ? (current.netProfit / current.totalRevenue) * 100 : 0;
    const prevMargin = previous.totalRevenue > 0 ? (previous.netProfit / previous.totalRevenue) * 100 : 0;
    const diff = Math.round(currMargin - prevMargin);
    if (Math.abs(diff) < 1) return null;
    const improved = diff > 0;
    return {
      id: "profit_margin",
      severity: improved ? "positive" : "negative",
      icon: improved ? "💰" : "⚠️",
      message: `Profit margin ${improved ? "improved" : "declined"} by ${Math.abs(diff)}% this period (now at ${Math.round(currMargin)}%)`,
    };
  },

  // 3. Refund rate
  ({ current }) => {
    const refundRate = current.totalOrders > 0
      ? ((current.refundedOrders / current.totalOrders) * 100).toFixed(1)
      : 0;
    if (refundRate <= 0) return null;
    const severity = refundRate > 10 ? "negative" : refundRate > 5 ? "warning" : "info";
    return {
      id: "refund_rate",
      severity,
      icon: "🔄",
      message: `Refund rate is ${refundRate}% this period (${current.refundedOrders} of ${current.totalOrders} orders refunded — ${fmt(current.refundLoss)} lost)`,
    };
  },

  // 4. Top product
  ({ current }) => {
    if (!current.topProduct) return null;
    return {
      id: "top_product",
      severity: "positive",
      icon: "🏆",
      message: `"${current.topProduct.name}" is the highest-revenue product — ${fmt(current.topProduct.revenue)} from ${current.topProduct.qty} units sold`,
    };
  },

  // 5. Largest expense category
  ({ current }) => {
    if (!current.largestExpenseCategory) return null;
    const { category, total } = current.largestExpenseCategory;
    return {
      id: "largest_expense",
      severity: "warning",
      icon: "💸",
      message: `"${category}" is the largest expense category at ${fmt(total)}, representing ${Math.round((total / current.totalExpenses) * 100)}% of total expenses`,
    };
  },

  // 6. Expense growth
  ({ current, previous }) => {
    const pct = pctChange(current.totalExpenses, previous.totalExpenses);
    if (Math.abs(pct) < 5) return null;
    const grew = pct > 0;
    return {
      id: "expense_trend",
      severity: grew ? "warning" : "positive",
      icon: grew ? "📊" : "✅",
      message: `Total expenses ${grew ? "increased" : "decreased"} by ${Math.abs(pct)}% vs the previous period (${fmt(previous.totalExpenses)} → ${fmt(current.totalExpenses)})`,
    };
  },

  // 7. Budget status
  ({ current }) => {
    if (!current.budgetAmount || current.budgetAmount <= 0) return null;
    const used = Math.round((current.totalExpenses / current.budgetAmount) * 100);
    if (used >= 100) {
      return {
        id: "budget_exceeded",
        severity: "negative",
        icon: "🚨",
        message: `Monthly expense budget exceeded! Used ${used}% — overspent by ${fmt(current.totalExpenses - current.budgetAmount)}`,
      };
    }
    if (used >= 80) {
      return {
        id: "budget_warning",
        severity: "warning",
        icon: "⚠️",
        message: `Expense budget at ${used}% — ${fmt(current.budgetAmount - current.totalExpenses)} remaining before limit`,
      };
    }
    return null;
  },

  // 8. Payment method insight
  ({ current }) => {
    if (!current.topPaymentMethod) return null;
    const { method, count, revenue } = current.topPaymentMethod;
    return {
      id: "payment_method",
      severity: "info",
      icon: "💳",
      message: `"${method}" is the most used payment method — ${count} transactions totalling ${fmt(revenue)}`,
    };
  },

  // 9. Order volume trend
  ({ current, previous }) => {
    const pct = pctChange(current.totalOrders, previous.totalOrders);
    if (Math.abs(pct) < 5) return null;
    const grew = pct > 0;
    return {
      id: "order_volume",
      severity: grew ? "positive" : "warning",
      icon: grew ? "🛍️" : "📦",
      message: `Order volume ${grew ? "grew" : "fell"} by ${Math.abs(pct)}% vs the previous period (${previous.totalOrders} → ${current.totalOrders} orders)`,
    };
  },

  // 10. Low performer
  ({ current }) => {
    if (!current.bottomProduct) return null;
    return {
      id: "low_performer",
      severity: "warning",
      icon: "🔻",
      message: `"${current.bottomProduct.name}" is the lowest-performing product — only ${fmt(current.bottomProduct.revenue)} from ${current.bottomProduct.qty} units sold`,
    };
  },
];

/**
 * Main entry point.
 * @param {{ current: Object, previous: Object }} data
 * @returns {{ insights: Array, generatedAt: string }}
 */
const generateInsights = (data) => {
  const insights = [];
  for (const gen of INSIGHT_GENERATORS) {
    try {
      const result = gen(data);
      if (result) insights.push(result);
    } catch {
      // Skip failed generators silently
    }
  }
  return {
    insights,
    generatedAt: new Date().toISOString(),
    count: insights.length,
  };
};

module.exports = { generateInsights, pctChange };
