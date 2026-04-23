// models/FinanceAuditLog.js
// Tracks all admin finance actions for accountability and compliance

const mongoose = require("mongoose");

const financeAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["create", "update", "delete", "export", "budget_set", "budget_delete"],
      required: true,
    },
    entityType: {
      type: String,
      enum: ["FinanceEntry", "Budget", "Report"],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    performedBy: {
      type: String,
      required: true,
      trim: true,
    },
    changes: {
      before: { type: mongoose.Schema.Types.Mixed, default: null },
      after: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    ipAddress: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

financeAuditLogSchema.index({ createdAt: -1 });
financeAuditLogSchema.index({ performedBy: 1 });
financeAuditLogSchema.index({ entityType: 1 });
financeAuditLogSchema.index({ action: 1 });

module.exports = mongoose.model("FinanceAuditLog", financeAuditLogSchema);
