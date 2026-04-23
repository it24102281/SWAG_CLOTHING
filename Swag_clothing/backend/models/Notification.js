const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    relatedOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
      index: true,
    },
    relatedProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cloth",
      default: null,
    },
    orderNumber: {
      type: String,
      default: "",
    },
    type: {
      type: String,
      enum: ["order_status_updated", "order_delivered", "order_cancelled", "refund_processed", "general"],
      default: "general",
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    actionType: {
      type: String,
      default: null, // e.g. "review"
    },
    actionLabel: {
      type: String,
      default: null, // e.g. "Write Review"
    },
  },
  {
    timestamps: true,
  }
);

// Index for fetching unread notifications
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
// Index for fetching all notifications
notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
