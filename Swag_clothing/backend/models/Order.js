const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Cloth", default: null },
    productName: { type: String, required: true, trim: true },
    image: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    oldStatus: { type: String, required: true },
    newStatus: { type: String, required: true },
    changedBy: { type: String, default: "system" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const trackingHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: String, default: "system" },
  },
  { _id: false }
);

const adminNoteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true },
    addedBy: { type: String, default: "admin" },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, trim: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    customerName: { type: String, required: true, trim: true, index: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    customerPhone: { type: String, required: true, trim: true, index: true },
    shippingAddress: { type: String, required: true, trim: true },
    deliveryInstructions: { type: String, default: "", trim: true },
    shippingProvider: { type: String, default: "", trim: true },
    trackingNumber: { type: String, default: "", trim: true, index: true },
    trackingUrl: { type: String, default: "", trim: true },
    items: { type: [orderItemSchema], default: [] },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, required: true, trim: true, default: "COD" },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Pending", "Failed", "Refunded"],
      default: "Pending",
      index: true,
    },
    orderStatus: {
      type: String,
      enum: ["Pending", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered", "Cancelled"],
      default: "Pending",
      index: true,
    },
    trackingStatus: {
      type: String,
      enum: ["Placed", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"],
      default: "Placed",
      index: true,
    },
    trackingHistory: { type: [trackingHistorySchema], default: [] },
    expectedDeliveryDate: { type: Date, default: null },
    deliveredDate: { type: Date, default: null },
    isDelayed: { type: Boolean, default: false, index: true },
    delayDays: { type: Number, default: 0 },
    priorityTags: [{ type: String, trim: true }],
    orderHealthScore: {
      type: String,
      enum: ["Healthy", "Attention Needed", "Critical"],
      default: "Healthy",
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    adminNotes: { type: [adminNoteSchema], default: [] },
    customerSummary: {
      totalOrders: { type: Number, default: 1 },
      totalSpent: { type: Number, default: 0 },
    },
    invoiceNumber: { type: String, default: "" },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: "", trim: true },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ createdAt: -1, orderStatus: 1 });
orderSchema.index({ customerEmail: 1, createdAt: -1 });
orderSchema.index({ customerPhone: 1, createdAt: -1 });
orderSchema.index({ totalAmount: -1 });

module.exports = mongoose.model("Order", orderSchema);
