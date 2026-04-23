// models/FinanceEntry.js (upgraded for A+ Finance Intelligence System)
// MVC Layer: Model – Financial transaction schema with budget tracking

const mongoose = require("mongoose");

// Extended expense categories for professional tracking
const EXPENSE_CATEGORIES = [
  "Inventory Purchase",
  "Marketing",
  "Delivery / Shipping",
  "Packaging",
  "Platform / Maintenance",
  "Salary",
  "Rent",
  "Utilities",
  "Miscellaneous",
  "Other Expense",
];

const INCOME_CATEGORIES = ["Sales", "Manual Income", "Other Income"];
const REFUND_CATEGORIES = ["Customer Refund", "Return Refund", "Partial Refund"];

const financeSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Income", "Expense", "Refund", "Adjustment", "Fee"],
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than 0"],
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },

    // ── UPGRADED: Proper expense category ───────────────────────
    category: {
      type: String,
      default: "Miscellaneous",
      trim: true,
    },

    // Expense sub-category for granular tracking
    expenseCategory: {
      type: String,
      default: "",
      trim: true,
    },

    paymentMethod: {
      type: String,
      default: "Bank Transfer",
      enum: ["Cash", "Bank Transfer", "Card", "Online Payment", "COD"],
    },

    paymentStatus: {
      type: String,
      default: "Completed",
      enum: ["Pending", "Completed", "Failed", "Cancelled"],
    },

    referenceId: {
      type: String,
      default: "",
      trim: true,
    },

    reference: {
      type: String,
      default: "",
      trim: true,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    date: {
      type: Date,
      default: Date.now,
    },

    // Link to order if this is an order-based refund/income
    orderId: {
      type: String,
      default: "",
      trim: true,
    },

    // The admin who created this entry
    createdBy: {
      type: String,
      default: "admin",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// ===== INDEXES =====
financeSchema.index({ date: -1 });
financeSchema.index({ type: 1 });
financeSchema.index({ category: 1 });
financeSchema.index({ paymentMethod: 1 });
financeSchema.index({ date: -1, type: 1 });
financeSchema.index({ date: -1, category: 1 });

/**
 * Budget Model – stores monthly budget settings + category budgets
 */
const budgetSchema = new mongoose.Schema({
  month: { type: String, required: true, unique: true }, // Format: "2024-03"
  budgetAmount: { type: Number, required: true, min: 0 },
  targetProfit: { type: Number, default: 0, min: 0 },
  // Category-level budget caps (optional, extensible)
  categoryBudgets: [
    {
      category: { type: String, required: true },
      amount: { type: Number, required: true, min: 0 },
    },
  ],
  updatedAt: { type: Date, default: Date.now },
  updatedBy: { type: String, default: "admin" },
});

budgetSchema.index({ month: -1 });

const FinanceEntry = mongoose.model("FinanceEntry", financeSchema);
const Budget = mongoose.model("Budget", budgetSchema);

module.exports = { FinanceEntry, Budget, EXPENSE_CATEGORIES, INCOME_CATEGORIES, REFUND_CATEGORIES };
