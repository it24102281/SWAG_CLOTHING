const crypto = require("crypto");
const { Parser } = require("json2csv");

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const TRACKING_STATUSES = [
  "Placed",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

const PAYMENT_STATUSES = ["Paid", "Pending", "Failed", "Refunded"];

const HEALTH_SCORE = {
  HEALTHY: "Healthy",
  ATTENTION: "Attention Needed",
  CRITICAL: "Critical",
};

const HIGH_VALUE_THRESHOLD = 3000;

const normalizeText = (value) => (value == null ? "" : String(value).trim());

const generateOrderId = () => `ORD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

const calculateOrderTotal = (items = []) =>
  items.reduce((sum, item) => sum + ((Number(item.price) || 0) * (Number(item.quantity) || 0)), 0);

const calculateDelayDays = (expectedDeliveryDate, referenceDate = new Date()) => {
  if (!expectedDeliveryDate) {
    return 0;
  }

  const expected = new Date(expectedDeliveryDate);
  if (Number.isNaN(expected.getTime())) {
    return 0;
  }

  const diffMs = referenceDate.getTime() - expected.getTime();
  return diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
};

const calculateOrderHealthScore = (order) => {
  const paymentStatus = normalizeText(order.paymentStatus);
  const delayDays = Number(order.delayDays) || 0;

  if (paymentStatus === "Failed" || delayDays >= 3) {
    return HEALTH_SCORE.CRITICAL;
  }

  if (paymentStatus === "Pending" || delayDays > 0) {
    return HEALTH_SCORE.ATTENTION;
  }

  return HEALTH_SCORE.HEALTHY;
};

/**
 * Determine the correct payment status.
 * COD orders stay "Pending" until delivered, then auto-resolve to "Paid".
 * Non-COD orders honour whatever status is stored.
 */
const normalizePaymentStatus = (paymentMethod, paymentStatus, orderStatus) => {
  const method = normalizeText(paymentMethod).toUpperCase();

  if (method === "COD") {
    // Auto-resolve COD payment to "Paid" once the order is delivered
    if (normalizeText(orderStatus) === "Delivered") return "Paid";
    return "Pending";
  }

  const normalized = normalizeText(paymentStatus);
  if (PAYMENT_STATUSES.includes(normalized)) return normalized;
  return "Pending";
};

const mapOrderStatusToTrackingStatus = (orderStatus) => {
  const normalized = normalizeText(orderStatus);

  if (normalized === "Pending") {
    return "Placed";
  }

  if (TRACKING_STATUSES.includes(normalized)) {
    return normalized;
  }

  return "Placed";
};

const normalizeTrackingStatus = (trackingStatus, orderStatus = "Pending") => {
  const normalized = normalizeText(trackingStatus);
  if (TRACKING_STATUSES.includes(normalized)) {
    return normalized;
  }

  return mapOrderStatusToTrackingStatus(orderStatus);
};

const calculatePriorityTags = (order, customerSummary = {}) => {
  const tags = new Set(Array.isArray(order.priorityTags) ? order.priorityTags : []);

  if ((Number(order.totalAmount) || 0) > HIGH_VALUE_THRESHOLD) {
    tags.add("High Value");
  }

  if ((Number(customerSummary.totalOrders) || 0) > 1) {
    tags.add("Repeat Customer");
  }

  if (normalizeText(order.paymentMethod).toUpperCase() === "COD") {
    tags.add("COD");
  }

  if ((Number(order.delayDays) || 0) > 0 || (order.expectedDeliveryDate && new Date(order.expectedDeliveryDate) < new Date())) {
    tags.add("Delayed");
  }

  return Array.from(tags);
};

const buildTrackingHistoryEntry = (status, updatedBy = "admin", updatedAt = new Date()) => ({
  status,
  updatedBy,
  updatedAt,
});

/**
 * When an admin jumps directly to a later tracking step (e.g. straight to
 * "Delivered" without going through Shipped / Out for Delivery), this helper
 * backfills all the intermediate tracking steps so the customer timeline
 * appears fully complete.
 *
 * Steps that are already present in trackingHistory are skipped.
 * New steps get timestamps spaced 1 minute apart, ending at the target time.
 *
 * @param {Array}  existingHistory   - Order's current trackingHistory array
 * @param {string} targetStatus      - The status the admin just set
 * @param {string} updatedBy         - Who made the change (admin name/email)
 * @param {Date}   targetTime        - Time of the target status event
 * @returns {Array}                  - The new, complete trackingHistory array
 */
const fillTrackingGaps = (existingHistory, targetStatus, updatedBy = "admin", targetTime = new Date()) => {
  const history = Array.isArray(existingHistory) ? [...existingHistory] : [];
  const existingStatuses = new Set(history.map((e) => e.status));

  const targetIdx = TRACKING_STATUSES.indexOf(targetStatus);
  if (targetIdx === -1) return history; // unknown status — leave as-is

  // Find the highest already-recorded step index
  let highestDoneIdx = -1;
  history.forEach((e) => {
    const i = TRACKING_STATUSES.indexOf(e.status);
    if (i > highestDoneIdx) highestDoneIdx = i;
  });

  // Collect steps that need to be backfilled (everything between last done and target)
  const missing = [];
  for (let i = highestDoneIdx + 1; i <= targetIdx; i++) {
    if (!existingStatuses.has(TRACKING_STATUSES[i])) {
      missing.push(TRACKING_STATUSES[i]);
    }
  }

  if (missing.length === 0) return history;

  // Assign timestamps: space them 1 minute apart leading up to targetTime
  const baseMs = targetTime.getTime() - (missing.length - 1) * 60000;
  missing.forEach((status, i) => {
    history.push(buildTrackingHistoryEntry(status, updatedBy, new Date(baseMs + i * 60000)));
  });

  return history;
};

const buildCustomerSummary = async (OrderModel, order) => {
  const customerEmail = normalizeText(order.customerEmail).toLowerCase();
  const customerId = order.userId || null;

  if (!customerEmail && !customerId) {
    return {
      totalOrders: 1,
      totalSpent: Number(order.totalAmount) || 0,
    };
  }

  const match = customerId
    ? { userId: customerId }
    : { customerEmail };

  const [summary] = await OrderModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: customerId ? "$userId" : "$customerEmail",
        totalOrders: { $sum: 1 },
        totalSpent: { $sum: "$totalAmount" },
      },
    },
  ]);

  return summary
    ? { totalOrders: summary.totalOrders, totalSpent: summary.totalSpent }
    : { totalOrders: 1, totalSpent: Number(order.totalAmount) || 0 };
};

const hydrateOrder = async (OrderModel, orderLike, { includeCustomerSummary = true } = {}) => {
  const order = typeof orderLike.toObject === "function" ? orderLike.toObject() : { ...orderLike };
  const now = new Date();

  order.orderId = normalizeText(order.orderId) || `ORD-${String(order._id || "").slice(-8).toUpperCase()}`;
  order.userId = order.userId || null;
  order.customerName = normalizeText(order.customerName);
  order.customerEmail = normalizeText(order.customerEmail).toLowerCase();
  order.customerPhone = normalizeText(order.customerPhone);
  order.shippingAddress = normalizeText(order.shippingAddress);
  order.items = Array.isArray(order.items) ? order.items : [];
  order.paymentMethod = normalizeText(order.paymentMethod) || "COD";
  // Pass orderStatus so COD auto-resolves to "Paid" on delivery
  order.paymentStatus = normalizePaymentStatus(order.paymentMethod, order.paymentStatus, order.orderStatus);
  order.orderStatus = normalizeText(order.orderStatus) || "Pending";
  order.trackingHistory = Array.isArray(order.trackingHistory) ? order.trackingHistory : [];
  order.trackingStatus = normalizeTrackingStatus(order.trackingStatus, order.orderStatus);
  order.expectedDeliveryDate = order.expectedDeliveryDate || null;
  order.deliveredDate = order.deliveredDate || null;
  order.delayDays = calculateDelayDays(order.expectedDeliveryDate, now);
  order.isDelayed = order.delayDays > 0 && order.orderStatus !== "Delivered" && order.orderStatus !== "Cancelled";

  const customerSummary = includeCustomerSummary
    ? await buildCustomerSummary(OrderModel, order)
    : (order.customerSummary || { totalOrders: 1, totalSpent: Number(order.totalAmount) || 0 });

  order.customerSummary = customerSummary;
  order.priorityTags = calculatePriorityTags(order, customerSummary);
  order.orderHealthScore = calculateOrderHealthScore(order);

  return order;
};

const buildOrderHistoryEntry = (oldStatus, newStatus, changedBy = "admin") => ({
  oldStatus,
  newStatus,
  changedBy,
  changedAt: new Date(),
});

const buildInvoiceNumber = (orderId, createdAt = new Date()) => {
  const datePart = new Date(createdAt).toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = String(orderId || "").slice(-6).toUpperCase();
  return `INV-${datePart}-${suffix}`;
};

const toCsv = (orders) => {
  const fields = [
    { label: "Order ID", value: "orderId" },
    { label: "Customer Name", value: "customerName" },
    { label: "Customer Email", value: "customerEmail" },
    { label: "Customer Phone", value: "customerPhone" },
    { label: "Payment Method", value: "paymentMethod" },
    { label: "Payment Status", value: "paymentStatus" },
    { label: "Order Status", value: "orderStatus" },
    { label: "Total Amount", value: "totalAmount" },
    { label: "Health Score", value: "orderHealthScore" },
    { label: "Priority Tags", value: (row) => (row.priorityTags || []).join(" | ") },
    { label: "Created At", value: "createdAt" },
    { label: "Updated At", value: "updatedAt" },
  ];

  const parser = new Parser({ fields });
  return parser.parse(orders);
};

module.exports = {
  ORDER_STATUSES,
  TRACKING_STATUSES,
  PAYMENT_STATUSES,
  HEALTH_SCORE,
  HIGH_VALUE_THRESHOLD,
  calculateDelayDays,
  calculateOrderHealthScore,
  calculatePriorityTags,
  normalizePaymentStatus,
  normalizeTrackingStatus,
  mapOrderStatusToTrackingStatus,
  buildCustomerSummary,
  calculateOrderTotal,
  generateOrderId,
  hydrateOrder,
  buildOrderHistoryEntry,
  buildTrackingHistoryEntry,
  fillTrackingGaps,
  buildInvoiceNumber,
  toCsv,
};