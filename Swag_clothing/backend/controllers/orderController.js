const PDFDocument = require("pdfkit");
const Order = require("../models/Order");
const { createNotification } = require("./notificationController");
const {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  TRACKING_STATUSES,
  buildCustomerSummary,
  buildInvoiceNumber,
  buildOrderHistoryEntry,
  buildTrackingHistoryEntry,
  fillTrackingGaps,
  calculateDelayDays,
  calculateOrderHealthScore,
  calculatePriorityTags,
  calculateOrderTotal,
  generateOrderId,
  mapOrderStatusToTrackingStatus,
  normalizePaymentStatus,
  normalizeTrackingStatus,
  hydrateOrder,
  toCsv,
} = require("../utils/orderUtils");
const { sendSuccess, sendError } = require("../utils/responseHandler");

const VALID_SORT_FIELDS = new Set([
  "createdAt",
  "updatedAt",
  "totalAmount",
  "orderId",
  "customerName",
  "paymentStatus",
  "orderStatus",
  "delayDays",
  "orderHealthScore",
]);

const normalizeString = (value) => (value == null ? "" : String(value).trim());

const mapLegacyItems = (items = []) =>
  items.map((item) => ({
    productId: item.productId || item.clothId || null,
    productName: item.productName || item.name || "Unnamed Product",
    image: item.image || "",
    quantity: Number(item.quantity) || 1,
    size: item.size || "",
    color: item.color || "",
    price: Number(item.price) || 0,
  }));

const resolveCustomerFields = (body = {}, currentUser = null, existingOrder = null) => {
  const legacyInfo = body.userInfo || {};
  return {
    customerName: normalizeString(body.customerName || body.userName || legacyInfo.name || existingOrder?.customerName || currentUser?.name),
    customerEmail: normalizeString(body.customerEmail || body.userEmail || legacyInfo.email || existingOrder?.customerEmail || currentUser?.email).toLowerCase(),
    customerPhone: normalizeString(body.customerPhone || legacyInfo.phone || existingOrder?.customerPhone),
    shippingAddress: normalizeString(body.shippingAddress || legacyInfo.address || existingOrder?.shippingAddress),
    deliveryInstructions: normalizeString(body.deliveryInstructions || existingOrder?.deliveryInstructions),
    shippingProvider: normalizeString(body.shippingProvider || existingOrder?.shippingProvider),
    trackingNumber: normalizeString(body.trackingNumber || existingOrder?.trackingNumber),
    trackingUrl: normalizeString(body.trackingUrl || existingOrder?.trackingUrl),
  };
};

const getOrderSummaryTotals = async (order) => {
  const match = order.userId ? { userId: order.userId } : { customerEmail: order.customerEmail };
  const totalOrders = await Order.countDocuments(match);
  const totals = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: order.userId ? "$userId" : "$customerEmail",
        totalSpent: { $sum: "$totalAmount" },
      },
    },
  ]);

  return {
    totalOrders: Math.max(totalOrders, 1),
    totalSpent: totals[0]?.totalSpent ?? (Number(order.totalAmount) || 0),
  };
};

const buildOrderPayload = async (body = {}, existingOrder = null, currentUser = null) => {
  const customerFields = resolveCustomerFields(body, currentUser, existingOrder);
  const items = Array.isArray(body.items)
    ? mapLegacyItems(body.items)
    : Array.isArray(existingOrder?.items)
      ? mapLegacyItems(existingOrder.items)
      : [];
  const expectedDeliveryDate = body.expectedDeliveryDate || body.shippingDetails?.estimatedDelivery || null;
  const totalAmount = calculateOrderTotal(items) || Number(body.totalAmount ?? body.total ?? 0) || 0;
  const paymentMethod = normalizeString(body.paymentMethod || "COD");
  const orderStatus = normalizeString(body.orderStatus || body.status || "Pending");
  const paymentStatus = normalizePaymentStatus(paymentMethod, body.paymentStatus || "Pending", orderStatus);
  const trackingStatus = normalizeTrackingStatus(body.trackingStatus || mapOrderStatusToTrackingStatus(orderStatus), orderStatus);
  const now = new Date();

  const baseOrder = {
    ...customerFields,
    userId: existingOrder?.userId || currentUser?._id || null,
    items,
    totalAmount,
    paymentMethod,
    paymentStatus,
    orderStatus,
    trackingStatus,
    expectedDeliveryDate,
    deliveredDate: body.deliveredDate || null,
    priorityTags: Array.isArray(body.priorityTags) ? body.priorityTags : [],
    adminNotes: Array.isArray(body.adminNotes) ? body.adminNotes : [],
    statusHistory: Array.isArray(body.statusHistory) ? body.statusHistory : [],
    trackingHistory: Array.isArray(body.trackingHistory)
      ? body.trackingHistory
      : Array.isArray(existingOrder?.trackingHistory)
        ? existingOrder.trackingHistory
        : [],
  };

  const order = existingOrder || new Order();

  Object.assign(order, baseOrder);

  order.delayDays = calculateDelayDays(order.expectedDeliveryDate, now);
  order.isDelayed = order.delayDays > 0 && order.orderStatus !== "Delivered" && order.orderStatus !== "Cancelled";

  const customerSummary = await getOrderSummaryTotals(order);
  order.customerSummary = customerSummary;
  order.priorityTags = calculatePriorityTags(order, customerSummary);
  order.orderHealthScore = calculateOrderHealthScore(order);

  if (!order.orderId) {
    order.orderId = generateOrderId();
  }

  if (!order.invoiceNumber) {
    order.invoiceNumber = buildInvoiceNumber(order._id || order.orderId, now);
  }

  return order;
};

const ensureOrderRuntimeFields = async (orderDoc) => {
  const order = await hydrateOrder(Order, orderDoc, { includeCustomerSummary: true });
  order.customerSummary = await getOrderSummaryTotals(order);
  order.priorityTags = calculatePriorityTags(order, order.customerSummary);
  order.orderHealthScore = calculateOrderHealthScore(order);
  order.delayDays = calculateDelayDays(order.expectedDeliveryDate, new Date());
  order.isDelayed = order.delayDays > 0 && order.orderStatus !== "Delivered" && order.orderStatus !== "Cancelled";
  return order;
};

const createOrder = async (req, res) => {
  try {
    const nextOrder = await buildOrderPayload(req.body, null, req.user || null);
    nextOrder.orderId = nextOrder.orderId || generateOrderId();
    nextOrder.invoiceNumber = nextOrder.invoiceNumber || buildInvoiceNumber(nextOrder.orderId, nextOrder.createdAt || new Date());

    if (!Array.isArray(nextOrder.statusHistory) || nextOrder.statusHistory.length === 0) {
      nextOrder.statusHistory = [buildOrderHistoryEntry("None", nextOrder.orderStatus, req.body.changedBy || "system")];
    }

    if (!Array.isArray(nextOrder.trackingHistory) || nextOrder.trackingHistory.length === 0) {
      nextOrder.trackingHistory = [buildTrackingHistoryEntry(nextOrder.trackingStatus || "Placed", req.body.changedBy || "system", nextOrder.createdAt || new Date())];
    }

    nextOrder.paymentStatus = normalizePaymentStatus(nextOrder.paymentMethod, nextOrder.paymentStatus);
    nextOrder.trackingStatus = normalizeTrackingStatus(nextOrder.trackingStatus, nextOrder.orderStatus);

    await nextOrder.save();

    const hydrated = await ensureOrderRuntimeFields(nextOrder);
    hydrated.invoiceNumber = nextOrder.invoiceNumber;
    await Order.findByIdAndUpdate(nextOrder._id, hydrated, { new: true, runValidators: true });

    const finalOrder = await Order.findById(nextOrder._id);
    return sendSuccess(res, await ensureOrderRuntimeFields(finalOrder), "Order created", 201);
  } catch (err) {
    return sendError(res, err.message || "Failed to create order");
  }
};

const buildListQuery = (query = {}) => {
  const filter = {};

  if (query.status && query.status !== "all") {
    filter.orderStatus = query.status;
  }

  if (query.payment && query.payment !== "all") {
    filter.paymentStatus = query.payment;
  }

  if (query.highValue === "true") {
    filter.totalAmount = { ...(filter.totalAmount || {}), $gt: 3000 };
  }

  if (query.delayed === "true") {
    filter.isDelayed = true;
  }

  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) {
      filter.createdAt.$gte = new Date(query.from);
    }
    if (query.to) {
      filter.createdAt.$lte = new Date(query.to);
    }
  }

  const search = normalizeString(query.search);
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { orderId: regex },
      { customerName: regex },
      { customerPhone: regex },
      { customerEmail: regex },
      { "items.productName": regex },
    ];
  }

  return filter;
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    const hydratedOrders = await Promise.all(orders.map((order) => ensureOrderRuntimeFields(order)));

    return sendSuccess(res, hydratedOrders);
  } catch (err) {
    return sendError(res, err.message || "Failed to fetch my orders");
  }
};

const getOrderTrackingByOrderId = async (req, res) => {
  try {
    const orderId = normalizeString(req.params.orderId);
    if (!orderId) {
      return sendError(res, "Order ID is required", 400);
    }

    const order = await Order.findOne({ orderId });
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const hydrated = await ensureOrderRuntimeFields(order);
    return sendSuccess(res, {
      orderId: hydrated.orderId,
      orderStatus: hydrated.orderStatus,
      paymentStatus: hydrated.paymentStatus,
      trackingStatus: hydrated.trackingStatus,
      trackingNumber: hydrated.trackingNumber || "",
      shippingProvider: hydrated.shippingProvider || "",
      trackingUrl: hydrated.trackingUrl || "",
      expectedDeliveryDate: hydrated.expectedDeliveryDate || null,
      deliveredDate: hydrated.deliveredDate || null,
      trackingHistory: hydrated.trackingHistory || [],
    });
  } catch (err) {
    return sendError(res, err.message || "Failed to fetch tracking details");
  }
};

const getAllOrders = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const skip = (page - 1) * limit;
    const sortField = VALID_SORT_FIELDS.has(req.query.sortBy) ? req.query.sortBy : "createdAt";
    const sortDirection = String(req.query.sortOrder).toLowerCase() === "asc" ? 1 : -1;

    const filter = buildListQuery(req.query);

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ [sortField]: sortDirection })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    const hydratedOrders = await Promise.all(orders.map((order) => ensureOrderRuntimeFields(order)));

    return sendSuccess(res, {
      orders: hydratedOrders,
      pagination: {
        total,
        page,
        limit,
        pages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    return sendError(res, err.message || "Failed to fetch orders");
  }
};

const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    return sendSuccess(res, await ensureOrderRuntimeFields(order));
  } catch (err) {
    return sendError(res, err.message || "Error fetching order");
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const newStatus = normalizeString(req.body.status || req.body.orderStatus);
    if (!ORDER_STATUSES.includes(newStatus)) {
      return sendError(res, `Invalid order status: ${newStatus}`, 400);
    }

    const oldStatus = order.orderStatus;
    order.orderStatus = newStatus;
    order.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    order.statusHistory.push(buildOrderHistoryEntry(oldStatus, newStatus, req.body.changedBy || "admin"));

    // ── Tracking: fill ALL intermediate steps so timeline is fully complete ──
    if (newStatus !== "Cancelled") {
      const nextTrackingStatus = mapOrderStatusToTrackingStatus(newStatus);
      const deliveredAt = newStatus === "Delivered" ? (req.body.deliveredDate ? new Date(req.body.deliveredDate) : new Date()) : new Date();
      order.trackingHistory = fillTrackingGaps(
        order.trackingHistory,
        nextTrackingStatus,
        req.body.changedBy || "admin",
        deliveredAt
      );
      order.trackingStatus = nextTrackingStatus;
    }

    // ── Auto-resolve payment on delivery ──
    if (newStatus === "Delivered") {
      order.deliveredDate = req.body.deliveredDate || new Date();
      order.isDelayed = false;
      order.delayDays = calculateDelayDays(order.expectedDeliveryDate, order.deliveredDate);
      // COD orders are collected on delivery — mark as Paid automatically
      if (String(order.paymentMethod || "").toUpperCase() === "COD" || order.paymentStatus === "Pending") {
        order.paymentStatus = "Paid";
      }
    }

    if (newStatus === "Cancelled") {
      order.deliveredDate = order.deliveredDate || null;
    }

    await order.save();
    const hydrated = await ensureOrderRuntimeFields(order);
    await Order.findByIdAndUpdate(order._id, hydrated, { new: true, runValidators: true });

    // Create notification for customer about order status update
    if (order.userId) {
      if (newStatus === "Delivered") {
        // Create product-specific delivery notifications so user can review them
        for (const item of order.items) {
          if (item.productId) {
            await createNotification(order.userId, {
              orderId: order._id,
              orderNumber: order.orderId,
              relatedProductId: item.productId,
              type: "order_delivered",
              title: "Product Delivered",
              message: `Your item "${item.productName}" has been delivered! Let us know what you think.`,
              actionType: "review",
              actionLabel: "Write Review",
            });
          }
        }
      } else {
        const statusMessages = {
          Pending: `Your order #${order.orderId} is awaiting confirmation.`,
          Confirmed: `Your order #${order.orderId} has been confirmed! ✓`,
          Processing: `Your order #${order.orderId} is being processed.`,
          Shipped: `Your order #${order.orderId} has been shipped! 📦`,
          "Out for Delivery": `Your order #${order.orderId} is out for delivery! 🚚`,
          Cancelled: `Your order #${order.orderId} has been cancelled.`,
        };

        const typeMap = {
          Cancelled: "order_cancelled",
        };

        await createNotification(order.userId, {
          orderId: order._id,
          orderNumber: order.orderId,
          type: typeMap[newStatus] || "order_status_updated",
          title: newStatus === "Cancelled" ? "Order Cancelled" : "Order Status Updated",
          message: statusMessages[newStatus] || `Your order #${order.orderId} status has been updated to ${newStatus}.`,
        });
      }
    }

    return sendSuccess(res, hydrated, "Order status updated");
  } catch (err) {
    return sendError(res, err.message || "Failed to update order status");
  }
};

const updatePaymentStatus = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const paymentStatus = normalizeString(req.body.status || req.body.paymentStatus);
    if (!PAYMENT_STATUSES.includes(paymentStatus)) {
      return sendError(res, `Invalid payment status: ${paymentStatus}`, 400);
    }

    order.paymentStatus = normalizePaymentStatus(order.paymentMethod, paymentStatus);
    await order.save();

    const hydrated = await ensureOrderRuntimeFields(order);
    await Order.findByIdAndUpdate(order._id, hydrated, { new: true, runValidators: true });

    return sendSuccess(res, hydrated, "Payment status updated");
  } catch (err) {
    return sendError(res, err.message || "Failed to update payment status");
  }
};

const updateOrderTracking = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const trackingStatus = normalizeString(req.body.trackingStatus);
    if (!TRACKING_STATUSES.includes(trackingStatus)) {
      return sendError(res, `Invalid tracking status: ${trackingStatus}`, 400);
    }

    if (req.body.trackingNumber !== undefined) {
      order.trackingNumber = normalizeString(req.body.trackingNumber);
    }
    if (req.body.shippingProvider !== undefined) {
      order.shippingProvider = normalizeString(req.body.shippingProvider);
    }
    if (req.body.trackingUrl !== undefined) {
      order.trackingUrl = normalizeString(req.body.trackingUrl);
    }
    if (req.body.expectedDeliveryDate !== undefined) {
      order.expectedDeliveryDate = req.body.expectedDeliveryDate || null;
    }
    if (req.body.deliveredDate !== undefined) {
      order.deliveredDate = req.body.deliveredDate || null;
    }

    order.trackingHistory = Array.isArray(order.trackingHistory) ? order.trackingHistory : [];
    order.trackingStatus = trackingStatus;

    const lastStatus = order.trackingHistory[order.trackingHistory.length - 1]?.status;
    if (lastStatus !== trackingStatus) {
      order.trackingHistory.push(buildTrackingHistoryEntry(trackingStatus, req.body.updatedBy || req.body.changedBy || "admin", new Date()));
    }

    if (trackingStatus === "Delivered") {
      order.orderStatus = "Delivered";
      order.deliveredDate = order.deliveredDate || new Date();
    }

    await order.save();
    const hydrated = await ensureOrderRuntimeFields(order);
    await Order.findByIdAndUpdate(order._id, hydrated, { new: true, runValidators: true });

    return sendSuccess(res, hydrated, "Tracking status updated");
  } catch (err) {
    return sendError(res, err.message || "Failed to update tracking status");
  }
};

const updateOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const orderPayload = await buildOrderPayload(req.body, order, req.user || null);
    orderPayload.statusHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    orderPayload.statusHistory.push(...(req.body.statusHistory || []));

    await orderPayload.save();
    const hydrated = await ensureOrderRuntimeFields(orderPayload);
    await Order.findByIdAndUpdate(orderPayload._id, hydrated, { new: true, runValidators: true });

    return sendSuccess(res, hydrated, "Order updated");
  } catch (err) {
    return sendError(res, err.message || "Failed to update order");
  }
};

const addNote = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const note = normalizeString(req.body.note);
    if (!note) {
      return sendError(res, "Note is required", 400);
    }

    order.adminNotes = Array.isArray(order.adminNotes) ? order.adminNotes : [];
    order.adminNotes.push({
      note,
      addedBy: normalizeString(req.body.addedBy) || "admin",
      addedAt: new Date(),
    });

    await order.save();
    return sendSuccess(res, await ensureOrderRuntimeFields(order), "Note added");
  } catch (err) {
    return sendError(res, err.message || "Failed to add note");
  }
};

const deleteOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    await Order.findByIdAndDelete(req.params.id);
    return sendSuccess(res, { deleted: true, orderId: order.orderId }, "Order deleted");
  } catch (err) {
    return sendError(res, err.message || "Failed to delete order");
  }
};

const bulkUpdateOrders = async (req, res) => {
  try {
    const { orderIds = [], status, paymentStatus, delete: shouldDelete } = req.body;

    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return sendError(res, "orderIds is required", 400);
    }

    const update = {};
    if (status) {
      update.orderStatus = status;
    }
    if (paymentStatus) {
      update.paymentStatus = paymentStatus;
    }

    if (shouldDelete) {
      const deleted = await Order.deleteMany({ _id: { $in: orderIds } });
      return sendSuccess(res, { deletedCount: deleted.deletedCount }, "Orders deleted");
    }

    const result = await Order.updateMany({ _id: { $in: orderIds } }, { $set: update });
    return sendSuccess(res, {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    }, "Bulk update completed");
  } catch (err) {
    return sendError(res, err.message || "Bulk update failed");
  }
};

const getOrderStatsSummary = async (req, res) => {
  try {
    const [statusCounts, revenueResult, delayedCount, paymentCounts] = await Promise.all([
      Order.aggregate([
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
      ]),
      Order.countDocuments({ isDelayed: true }),
      Order.aggregate([
        { $group: { _id: "$paymentStatus", count: { $sum: 1 } } },
      ]),
    ]);

    const statusMap = Object.fromEntries(statusCounts.map((row) => [row._id, row.count]));
    const paymentMap = Object.fromEntries(paymentCounts.map((row) => [row._id, row.count]));
    const revenue = revenueResult[0]?.revenue || 0;
    const totalOrders = revenueResult[0]?.totalOrders || 0;

    return sendSuccess(res, {
      totalOrders,
      revenue,
      delayedOrders: delayedCount,
      statusCounts: {
        Pending: statusMap.Pending || 0,
        Confirmed: statusMap.Confirmed || 0,
        Processing: statusMap.Processing || 0,
        Shipped: statusMap.Shipped || 0,
        "Out for Delivery": statusMap["Out for Delivery"] || 0,
        Delivered: statusMap.Delivered || 0,
        Cancelled: statusMap.Cancelled || 0,
      },
      paymentCounts: {
        Paid: paymentMap.Paid || 0,
        Pending: paymentMap.Pending || 0,
        Failed: paymentMap.Failed || 0,
        COD: paymentMap.COD || 0,
        Refunded: paymentMap.Refunded || 0,
      },
    });
  } catch (err) {
    return sendError(res, err.message || "Failed to load summary stats");
  }
};

const getOrderReport = async (req, res) => {
  return getOrderStatsSummary(req, res);
};

const getMonthlyOrderReport = async (req, res) => {
  try {
    const report = await Order.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
          revenue: { $sum: "$totalAmount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    return sendSuccess(res, report);
  } catch (err) {
    return sendError(res, err.message || "Failed to generate report");
  }
};

const exportOrdersCsv = async (req, res) => {
  try {
    const orders = await Order.find(buildListQuery(req.query)).sort({ createdAt: -1 });
    const hydrated = await Promise.all(orders.map((order) => ensureOrderRuntimeFields(order)));
    const csv = toCsv(hydrated);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="orders-export.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return sendError(res, err.message || "Failed to export CSV");
  }
};

const generateInvoice = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    const hydrated = await ensureOrderRuntimeFields(order);
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const filename = `${hydrated.invoiceNumber || hydrated.orderId}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);

    doc.pipe(res);

    doc.fontSize(22).text("SWAG Clothing", { align: "left" });
    doc.moveDown(0.5);
    doc.fontSize(12).text(`Invoice: ${hydrated.invoiceNumber || hydrated.orderId}`);
    doc.text(`Order ID: ${hydrated.orderId}`);
    doc.text(`Customer: ${hydrated.customerName}`);
    doc.text(`Email: ${hydrated.customerEmail}`);
    doc.text(`Phone: ${hydrated.customerPhone}`);
    doc.text(`Status: ${hydrated.orderStatus}`);
    doc.text(`Payment: ${hydrated.paymentStatus}`);
    doc.moveDown();

    doc.fontSize(14).text("Items");
    doc.moveDown(0.25);
    hydrated.items.forEach((item, index) => {
      doc.fontSize(11).text(`${index + 1}. ${item.productName} x ${item.quantity} - ${item.size || "N/A"} / ${item.color || "N/A"} - ${item.price}`);
    });

    doc.moveDown();
    doc.fontSize(13).text(`Total Amount: ${hydrated.totalAmount}`);
    doc.text(`Generated At: ${new Date().toLocaleString()}`);

    doc.end();
  } catch (err) {
    return sendError(res, err.message || "Failed to generate invoice");
  }
};

// Cancel Order (Customer-side)
const cancelOrder = async (req, res) => {
  try {
    const { id: orderId } = req.params;
    const { reason = "Customer cancelled order" } = req.body;
    const currentUserId = req.user?._id;  // Changed from req.user.id to req.user._id

    console.log("=== CANCEL ORDER DEBUG ===");
    console.log("Order ID from params:", orderId);
    console.log("Current User ID:", currentUserId);
    console.log("Req.user object:", req.user);
    console.log("Request body:", req.body);

    if (!orderId) {
      return sendError(res, "Order ID is required", 400);
    }

    if (!currentUserId) {
      return sendError(res, "User not authenticated", 401);
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return sendError(res, "Order not found", 404);
    }

    console.log("Found order:", order._id);
    console.log("Order userId:", order.userId);
    console.log("Current userId:", currentUserId);

    // Verify user owns this order
    if (String(order.userId) !== String(currentUserId)) {
      return sendError(res, "Unauthorized: You can only cancel your own orders", 403);
    }

    // Check if order can be cancelled (only Pending, Confirmed and Processing statuses)
    const cancellableStatuses = ["Pending", "Confirmed", "Processing"];
    if (!cancellableStatuses.includes(order.orderStatus)) {
      return sendError(res, `Cannot cancel orders in ${order.orderStatus} status. Orders can only be cancelled within 3 hours if still Pending, Confirmed or Processing.`, 400);
    }

    // Check 3-hour cancellation window
    const createdTime = new Date(order.createdAt);
    const currentTime = new Date();
    const hoursSinceCreation = (currentTime - createdTime) / (1000 * 60 * 60);

    console.log("Hours since creation:", hoursSinceCreation);

    if (hoursSinceCreation > 3) {
      return sendError(res, `Cancellation window has expired. Orders can only be cancelled within 3 hours of creation.`, 400);
    }

    // Update order status
    const oldStatus = order.orderStatus;
    order.orderStatus = "Cancelled";
    order.cancelledAt = new Date();
    order.cancellationReason = reason;

    // Add to status history
    if (!Array.isArray(order.statusHistory)) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      oldStatus,
      newStatus: "Cancelled",
      changedBy: "customer",
      changedAt: new Date(),
    });

    await order.save();

    console.log("Order cancelled successfully");

    // Create notification for customer about cancellation
    await createNotification(order.userId, {
      orderId: order._id,
      orderNumber: order.orderId,
      type: "order_cancelled",
      title: "Order Cancelled",
      message: `Your order #${order.orderId} has been cancelled. Amount: Rs ${order.totalAmount?.toFixed(2) || "0.00"}`,
    });

    return sendSuccess(res, order, "Order cancelled successfully");
  } catch (err) {
    console.error("Cancel order error:", err);
    return sendError(res, err.message || "Failed to cancel order");
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getOrderById,
  getMyOrders,
  updateOrder,
  updatePaymentStatus,
  updateOrderStatus,
  addNote,
  getOrderTrackingByOrderId,
  deleteOrder,
  bulkUpdateOrders,
  updateOrderTracking,
  getOrderStatsSummary,
  exportOrdersCsv,
  generateInvoice,
  getMonthlyOrderReport,
  getOrderReport,
  cancelOrder,
};