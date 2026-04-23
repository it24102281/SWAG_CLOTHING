// controllers/financeController.js (A+ upgraded)
// MVC Layer: Controller – Finance Entry CRUD with Audit Logging

const { FinanceEntry, Budget, EXPENSE_CATEGORIES, INCOME_CATEGORIES, REFUND_CATEGORIES } = require("../models/FinanceEntry");
const FinanceAuditLog = require("../models/FinanceAuditLog");
const Order = require("../models/Order");

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const VALID_TRANSACTION_TYPES = ["Income", "Expense", "Refund"];
const VALID_PAYMENT_METHODS = ["Cash", "Bank Transfer", "Card", "Online Payment", "COD"];
const VALID_PAYMENT_STATUSES = ["Pending", "Completed", "Failed", "Cancelled"];

const ALL_CATEGORIES = [
  ...INCOME_CATEGORIES,
  ...EXPENSE_CATEGORIES,
  ...REFUND_CATEGORIES,
  // Legacy categories for backward compat
  "Sales", "Salary", "Rent", "Marketing", "Utilities", "Other Expense",
  "Other", "General", "PettyCash", "Inventory", "Maintenance", "Refund", "Miscellaneous",
];

const MAX_TRANSACTION_AMOUNT = 10000000;
const MIN_DESCRIPTION_LENGTH = 5;
const MAX_DESCRIPTION_LENGTH = 200;
const MAX_NOTES_LENGTH = 500;

// ─────────────────────────────────────────────────────────────
// VALIDATION
// ─────────────────────────────────────────────────────────────

const isMeaningless = (value) => {
  const n = String(value || "").toLowerCase().replace(/\s+/g, "");
  return ["test", "aaa", "12345", "qwerty", "abcde", "xxx", "zzz"].includes(n) ||
    /^([a-z0-9])\1{3,}$/i.test(n);
};

const hasUnsafeHtml = (value) => /[<>]/.test(String(value || ""));

const getTodayStr = () => new Date().toISOString().slice(0, 10);
const getMinDateStr = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 10);
  return d.toISOString().slice(0, 10);
};

const validateFinancePayload = (payload = {}) => {
  const type = String(payload.type || "").trim();
  const category = String(payload.category || "").trim();
  const amountRaw = String(payload.amount ?? "").trim();
  const paymentMethod = String(payload.paymentMethod || "").trim();
  const paymentStatus = String(payload.paymentStatus || "Completed").trim();
  const txDate = String(payload.transactionDate || payload.date || "").trim();
  const description = String(payload.description || "").trim();
  const notes = String(payload.notes || "").trim();

  if (!type || !VALID_TRANSACTION_TYPES.includes(type))
    return { ok: false, message: "Valid transaction type is required (Income / Expense / Refund)" };

  // Category validation – allow any string (flexible)
  if (!category) return { ok: false, message: "Category is required" };

  if (!amountRaw) return { ok: false, message: "Amount is required" };
  if (!/^\d+(\.\d{1,2})?$/.test(amountRaw))
    return { ok: false, message: "Enter a valid amount (numbers only, up to 2 decimal places)" };

  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0)
    return { ok: false, message: "Amount must be greater than 0" };
  if (amount > MAX_TRANSACTION_AMOUNT)
    return { ok: false, message: `Amount cannot exceed Rs. ${MAX_TRANSACTION_AMOUNT.toLocaleString()}` };

  if (!paymentMethod || !VALID_PAYMENT_METHODS.includes(paymentMethod))
    return { ok: false, message: "Valid payment method is required" };

  if (!paymentStatus || !VALID_PAYMENT_STATUSES.includes(paymentStatus))
    return { ok: false, message: "Valid payment status is required" };

  const parsedDate = new Date(txDate);
  if (!txDate || isNaN(parsedDate.getTime()))
    return { ok: false, message: "Valid transaction date is required" };

  const normalizedDate = parsedDate.toISOString().slice(0, 10);
  if (normalizedDate > getTodayStr())
    return { ok: false, message: "Future dates are not allowed" };
  if (normalizedDate < getMinDateStr())
    return { ok: false, message: "Transaction date is too old (max 10 years back)" };

  if (!description)
    return { ok: false, message: "Description is required" };
  if (description.length < MIN_DESCRIPTION_LENGTH)
    return { ok: false, message: "Description must be at least 5 characters" };
  if (description.length > MAX_DESCRIPTION_LENGTH)
    return { ok: false, message: "Description cannot exceed 200 characters" };
  if (isMeaningless(description))
    return { ok: false, message: "Please enter a meaningful description" };
  if (hasUnsafeHtml(description) || hasUnsafeHtml(notes))
    return { ok: false, message: "HTML tags are not allowed" };
  if (notes.length > MAX_NOTES_LENGTH)
    return { ok: false, message: "Notes cannot exceed 500 characters" };

  return {
    ok: true,
    data: { type, category, amount, paymentMethod, paymentStatus, date: parsedDate, description, notes },
  };
};

// ─────────────────────────────────────────────────────────────
// AUDIT HELPER
// ─────────────────────────────────────────────────────────────

const audit = (action, entityType, entityId, performedBy, changes = {}, note = "") => {
  FinanceAuditLog.create({ action, entityType, entityId, performedBy, changes, note }).catch(() => {});
};

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

const createFinanceEntry = async (req, res) => {
  try {
    const validation = validateFinancePayload(req.body);
    if (!validation.ok)
      return res.status(400).json({ error: "Validation failed", details: validation.message });

    const entry = new FinanceEntry({
      ...validation.data,
      referenceId: req.body.referenceId || req.body.reference || "",
      reference: req.body.reference || "",
      notes: validation.data.notes,
      createdBy: req.user?.email || "admin",
    });
    await entry.save();

    audit("create", "FinanceEntry", entry._id, req.user?.email || "admin", { before: null, after: entry.toObject() }, `Created ${entry.type}: ${entry.description}`);

    return res.status(201).json({ success: true, data: entry });
  } catch (err) {
    const msg = err.errors ? Object.values(err.errors).map((e) => e.message).join(", ") : err.message;
    return res.status(400).json({ error: "Failed to create entry", details: msg });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

const getAllFinanceEntries = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.type && VALID_TRANSACTION_TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.startDate || req.query.endDate) {
      filter.date = {};
      if (req.query.startDate) filter.date.$gte = new Date(req.query.startDate);
      if (req.query.endDate) { const e = new Date(req.query.endDate); e.setHours(23,59,59); filter.date.$lte = e; }
    }

    const [entries, total] = await Promise.all([
      FinanceEntry.find(filter).sort({ date: -1 }).limit(limit).skip(skip).lean(),
      FinanceEntry.countDocuments(filter),
    ]);

    res.json({ data: entries, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch entries" });
  }
};

const getRevenueReport = async (req, res) => {
  try {
    const entries = await FinanceEntry.aggregate([
      { $group: { _id: { year: { $year: "$date" }, month: { $month: "$date" } }, income: { $sum: { $cond: [{ $eq: ["$type", "Income"] }, "$amount", 0] } }, expense: { $sum: { $cond: [{ $eq: ["$type", "Expense"] }, "$amount", 0] } } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
      { $project: { _id: 0, month: { $concat: [{ $arrayElemAt: [["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], "$_id.month"] }, " ", { $toString: "$_id.year" }] }, income: 1, expense: 1, profit: { $subtract: ["$income", "$expense"] } } },
    ]);
    res.json(entries);
  } catch {
    res.status(500).json({ error: "Failed to generate revenue report" });
  }
};

const getBudgetStatus = async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const budget = await Budget.findOne({ month });
    const [year, mon] = month.split("-").map(Number);
    const startDate = new Date(year, mon - 1, 1);
    const endDate = new Date(year, mon, 1);

    const entries = await FinanceEntry.find({ date: { $gte: startDate, $lt: endDate } });
    const totalIncome = entries.filter((e) => e.type === "Income").reduce((s, e) => s + e.amount, 0);
    const totalExpense = entries.filter((e) => e.type === "Expense").reduce((s, e) => s + e.amount, 0);
    const netProfit = totalIncome - totalExpense;
    const budgetAmount = budget?.budgetAmount || 0;
    const usedPercent = budgetAmount > 0 ? Math.round((totalExpense / budgetAmount) * 100) : 0;

    res.json({
      month, budgetAmount, targetProfit: budget?.targetProfit || 0,
      totalIncome, totalExpense, netProfit,
      usedPercent,
      overBudget: totalExpense > budgetAmount && budgetAmount > 0,
      alertLevel: usedPercent >= 100 ? "exceeded" : usedPercent >= 80 ? "warning" : usedPercent >= 60 ? "caution" : "healthy",
      profitAlert: netProfit >= (budget?.targetProfit || 0) ? "green" : "red",
    });
  } catch {
    res.status(500).json({ error: "Failed to get budget status" });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

const updateFinanceEntry = async (req, res) => {
  try {
    if (!req.params.id) return res.status(400).json({ error: "Entry ID is required" });

    const validation = validateFinancePayload(req.body);
    if (!validation.ok)
      return res.status(400).json({ error: "Validation error", details: validation.message });

    const before = await FinanceEntry.findById(req.params.id).lean();
    if (!before) return res.status(404).json({ error: "Entry not found" });

    const entry = await FinanceEntry.findByIdAndUpdate(
      req.params.id,
      { ...validation.data, notes: validation.data.notes },
      { new: true, runValidators: true }
    );

    audit("update", "FinanceEntry", entry._id, req.user?.email || "admin", { before, after: entry.toObject() }, `Updated ${entry.type}: ${entry.description}`);

    return res.json({ success: true, data: entry, message: "Entry updated successfully" });
  } catch (err) {
    const msg = err.errors ? Object.values(err.errors).map((e) => e.message).join(", ") : err.message;
    return res.status(400).json({ error: "Failed to update entry", details: msg });
  }
};

const updateBudget = async (req, res) => {
  try {
    const { month, budgetAmount, targetProfit, categoryBudgets } = req.body;
    if (!month) return res.status(400).json({ error: "Month is required" });
    if (!budgetAmount || Number(budgetAmount) < 0) return res.status(400).json({ error: "Valid budget amount required" });

    const before = await Budget.findOne({ month }).lean();
    const budget = await Budget.findOneAndUpdate(
      { month },
      { month, budgetAmount: Number(budgetAmount), targetProfit: Number(targetProfit || 0), categoryBudgets: categoryBudgets || [], updatedAt: new Date(), updatedBy: req.user?.email || "admin" },
      { upsert: true, new: true }
    );

    audit("budget_set", "Budget", budget._id, req.user?.email || "admin", { before, after: budget.toObject() }, `Budget set for ${month}`);

    res.json({ success: true, data: budget });
  } catch (err) {
    res.status(400).json({ error: "Failed to update budget", details: err.message });
  }
};

const deleteBudget = async (req, res) => {
  try {
    const month = req.body?.month || req.query?.month;
    if (!month) return res.status(400).json({ error: "Month is required" });

    const deleted = await Budget.findOneAndDelete({ month });
    if (!deleted) return res.status(404).json({ error: "Budget not found for selected month" });

    audit("budget_delete", "Budget", deleted._id, req.user?.email || "admin", { before: deleted.toObject(), after: null }, `Budget deleted for ${month}`);

    return res.json({ success: true, message: "Budget deleted successfully" });
  } catch {
    return res.status(500).json({ error: "Failed to delete budget" });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

const deleteFinanceEntry = async (req, res) => {
  try {
    const entry = await FinanceEntry.findById(req.params.id);
    if (!entry) return res.status(404).json({ error: "Entry not found" });

    const snapshot = entry.toObject();
    await FinanceEntry.findByIdAndDelete(req.params.id);

    audit("delete", "FinanceEntry", entry._id, req.user?.email || "admin", { before: snapshot, after: null }, `Deleted ${entry.type}: ${entry.description}`);

    res.json({ success: true, message: "Entry deleted successfully" });
  } catch {
    res.status(500).json({ error: "Failed to delete entry" });
  }
};

// ─────────────────────────────────────────────────────────────
// LEGACY / COMBINED ENDPOINTS (kept for backward compat)
// ─────────────────────────────────────────────────────────────

const getFinanceReport = async (req, res) => {
  try {
    const allEntries = await FinanceEntry.find();
    const totalIncome = allEntries.filter((e) => e.type === "Income").reduce((s, e) => s + e.amount, 0);
    const totalExpense = allEntries.filter((e) => e.type === "Expense").reduce((s, e) => s + e.amount, 0);
    const netProfit = totalIncome - totalExpense;
    res.json({ totalIncome, totalExpense, netProfit });
  } catch {
    res.status(500).json({ error: "Failed to generate report" });
  }
};

const getOrderIncome = async (req, res) => {
  try {
    const paidOrders = await Order.find({ paymentStatus: { $in: ["Paid", "Completed"] }, orderStatus: { $in: ["Delivered", "Shipped", "Out for Delivery"] } });
    const orderIncome = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    res.json({ orderIncome, orderCount: paidOrders.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch order income", details: err.message });
  }
};

const getComprehensiveFinanceReport = async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const [year, mon] = month.split("-").map(Number);
    const startDate = new Date(year, mon - 1, 1);
    const endDate = new Date(year, mon, 1);

    const [paidOrders, entries, budget] = await Promise.all([
      Order.find({ paymentStatus: { $in: ["Paid", "Completed"] }, createdAt: { $gte: startDate, $lt: endDate } }),
      FinanceEntry.find({ date: { $gte: startDate, $lt: endDate } }),
      Budget.findOne({ month }),
    ]);

    const orderIncome = paidOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const manualIncome = entries.filter((e) => e.type === "Income").reduce((s, e) => s + e.amount, 0);
    const totalExpenses = entries.filter((e) => e.type === "Expense").reduce((s, e) => s + e.amount, 0);
    const refunds = entries.filter((e) => e.type === "Refund").reduce((s, e) => s + e.amount, 0);
    const totalIncome = orderIncome + manualIncome;
    const netProfit = totalIncome - totalExpenses - refunds;
    const budgetAmount = budget?.budgetAmount || 0;
    const usedPercent = budgetAmount > 0 ? Math.round((totalExpenses / budgetAmount) * 100) : 0;

    res.json({
      month, orderIncome, manualIncome, totalIncome, totalExpenses, refunds, netProfit,
      budget: budget || { budgetAmount: 0, targetProfit: 0 },
      orderCount: paidOrders.length,
      usedPercent,
      alertLevel: usedPercent >= 100 ? "exceeded" : usedPercent >= 80 ? "warning" : usedPercent >= 60 ? "caution" : "healthy",
      budgetStatus: {
        overBudget: totalExpenses > budgetAmount && budgetAmount > 0,
        profitAlert: netProfit >= (budget?.targetProfit || 0) ? "green" : "red",
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate comprehensive report", details: err.message });
  }
};

const getAllFinanceData = async (req, res) => {
  try {
    const [orders, entries] = await Promise.all([
      Order.find({ paymentStatus: { $in: ["Paid", "Completed", "Pending"] } }).lean(),
      FinanceEntry.find().lean(),
    ]);
    const transactions = [
      ...orders.map((o) => ({ id: o._id, type: o.paymentStatus === "Paid" || o.paymentStatus === "Completed" ? "Order Income" : "Pending Order", amount: o.totalAmount, description: `Order ${o.orderId} - ${o.customerName}`, category: "Sales", date: o.createdAt, status: o.paymentStatus, source: "order" })),
      ...entries.map((e) => ({ id: e._id, type: e.type, amount: e.amount, description: e.description, category: e.category, date: e.date, status: "Recorded", source: "manual" })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({
      transactions,
      summary: {
        orderIncome: orders.filter((o) => ["Paid", "Completed"].includes(o.paymentStatus)).reduce((s, o) => s + o.totalAmount, 0),
        manualIncome: entries.filter((e) => e.type === "Income").reduce((s, e) => s + e.amount, 0),
        expenses: entries.filter((e) => e.type === "Expense").reduce((s, e) => s + e.amount, 0),
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch finance data", details: err.message });
  }
};

module.exports = {
  getAllFinanceEntries,
  createFinanceEntry,
  updateFinanceEntry,
  deleteFinanceEntry,
  getRevenueReport,
  getBudgetStatus,
  updateBudget,
  deleteBudget,
  getFinanceReport,
  getOrderIncome,
  getComprehensiveFinanceReport,
  getAllFinanceData,
};
