// routes/orders.js (expanded MVC Routes)
// MVC Layer: Route – Maps HTTP verbs + paths to Order Controller methods

const express = require("express");
const router = express.Router();
const {
  createOrder,
  getAllOrders,
  getOrderById,
  getMyOrders,
  getOrderTrackingByOrderId,
  updatePaymentStatus,
  updateOrderStatus,
  updateOrderTracking,
  updateOrder,
  addNote,
  generateInvoice,
  getMonthlyOrderReport,
  getOrderReport,
  deleteOrder,
  bulkUpdateOrders,
  getOrderStatsSummary,
  exportOrdersCsv,
  cancelOrder,
} = require("../controllers/orderController");
const { protect } = require("../middleware/authMiddleware");
const {
  validateMongoIdParam,
  validateOrderCreate,
  validateOrderStatusUpdate,
  validateOrderPaymentUpdate,
  validateOrderTrackingUpdate,
  validateOrderNoteCreate,
} = require('../middleware/requestValidation');

// POST /api/orders – Create new order
router.post("/", protect, validateOrderCreate, createOrder);

// GET /api/orders/my-orders – Current customer's orders
router.get("/my-orders", protect, getMyOrders);

// GET /api/orders/track/:orderId – Public tracking lookup by order ID
router.get("/track/:orderId", getOrderTrackingByOrderId);

// GET /api/orders/stats/summary – Dashboard summary cards
router.get("/stats/summary", getOrderStatsSummary);

// GET /api/orders/report – Legacy report alias
router.get("/report", getOrderReport);

// GET /api/orders/report/monthly – Monthly order & revenue report
router.get("/report/monthly", getMonthlyOrderReport);

// GET /api/orders/export/csv – Export orders as CSV
router.get("/export/csv", exportOrdersCsv);

// POST /api/orders/bulk-update – Bulk update selected orders
router.post("/bulk-update", bulkUpdateOrders);

// GET /api/orders – Get all orders
router.get("/", getAllOrders);

// ========== SPECIFIC SUB-ROUTES (MUST come before generic /:id routes) ==========

// GET /api/orders/:id/invoice – Generate invoice for order
router.get("/:id/invoice", validateMongoIdParam, generateInvoice);

// POST /api/orders/:id/notes – Add admin note
router.post("/:id/notes", validateMongoIdParam, validateOrderNoteCreate, addNote);

// PATCH /api/orders/:id/payment – Update payment status
router.patch("/:id/payment", validateMongoIdParam, validateOrderPaymentUpdate, updatePaymentStatus);
router.put("/:id/payment", validateMongoIdParam, validateOrderPaymentUpdate, updatePaymentStatus);

// PATCH /api/orders/:id/status – Update fulfillment status lifecycle
router.patch("/:id/status", validateMongoIdParam, validateOrderStatusUpdate, updateOrderStatus);
router.put("/:id/status", validateMongoIdParam, validateOrderStatusUpdate, updateOrderStatus);

// PATCH /api/orders/:id/tracking – Update shipment tracking lifecycle
router.patch("/:id/tracking", protect, validateMongoIdParam, validateOrderTrackingUpdate, updateOrderTracking);

// PATCH /api/orders/:id/cancel – Cancel order (3h window for customers)
router.patch("/:id/cancel", protect, validateMongoIdParam, cancelOrder);

// ========== GENERIC ROUTES (MUST come after all specific sub-routes) ==========

// PUT /api/orders/:id – Generic update (used by Orders.js page)
router.put("/:id", validateMongoIdParam, updateOrder);

// GET /api/orders/:id – Get single order (MUST come AFTER all /:id/* routes)
router.get("/:id", validateMongoIdParam, getOrderById);

// DELETE /api/orders/:id – Delete order (admin only, not shipped)
router.delete("/:id", validateMongoIdParam, deleteOrder);

module.exports = router;
