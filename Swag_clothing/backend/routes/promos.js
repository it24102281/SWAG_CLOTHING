// routes/promos.js (NEW MVC Route)
// MVC Layer: Route – Maps HTTP verbs + paths to Promo Code Controller methods

const express = require("express");
const router = express.Router();
const {
  createPromoCode,
  getAllPromoCodes,
  getPromoCode,
  updatePromoCode,
  togglePromoCode,
  deletePromoCode,
  validatePromoCode,
  getPromoReport,
} = require("../controllers/promoController");
const { protect, isAdmin } = require("../middleware/authMiddleware");

// GET /api/promos – All promo codes (admin dashboard)
router.get("/", protect, isAdmin, getAllPromoCodes);

// GET /api/promos/:code – Get specific promo code details
router.get("/:code", protect, isAdmin, getPromoCode);

// POST /api/promos – Create new promo code (admin)
router.post("/", protect, isAdmin, createPromoCode);

// POST /api/promos/validate – Validate and apply promo code at checkout (customer)
router.post("/validate", validatePromoCode);

// PUT /api/promos/:id – Update promo code (admin)
router.put("/:id", protect, isAdmin, updatePromoCode);

// PUT /api/promos/:id/toggle – Toggle promo code ON/OFF (admin)
router.put("/:id/toggle", protect, isAdmin, togglePromoCode);

// GET /api/promos/report/stats – Promo usage statistics (admin)
router.get("/report/stats", protect, isAdmin, getPromoReport);

// DELETE /api/promos/:id – Delete promo code (admin)
router.delete("/:id", protect, isAdmin, deletePromoCode);

module.exports = router;
