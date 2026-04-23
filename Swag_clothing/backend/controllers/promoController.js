// controllers/promoController.js
// MVC Layer: Controller – Handles Promo Code Management

const PromoCode = require("../models/PromoCode");
const Order = require("../models/Order");

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

/**
 * Create a new promo code (admin only)
 */
const createPromoCode = async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      maxDiscountValue,
      minCartValue,
      maxUses,
      maxUsesPerUser,
      startDate,
      endDate,
      description,
      applicableCategories,
      applicableProducts,
    } = req.body;

    // Validate required fields
    if (!code || !discountType || !discountValue) {
      return res.status(400).json({ error: "Code, discountType, and discountValue are required" });
    }

    // Check if code already exists
    const existingCode = await PromoCode.findOne({ code: code.toUpperCase() });
    if (existingCode) {
      return res.status(400).json({ error: "Promo code already exists" });
    }

    const promoCode = new PromoCode({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      maxDiscountValue,
      minCartValue: minCartValue || 0,
      maxUses: maxUses !== undefined ? maxUses : -1, // -1 = unlimited
      maxUsesPerUser: maxUsesPerUser || 1,
      startDate,
      endDate,
      description,
      applicableCategories: applicableCategories || [],
      applicableProducts: applicableProducts || [],
    });

    await promoCode.save();
    res.status(201).json(promoCode);
  } catch (err) {
    res.status(400).json({ error: "Failed to create promo code", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

/**
 * Get all promo codes (admin dashboard)
 */
const getAllPromoCodes = async (req, res) => {
  try {
    // Sort by most recently created
    const promoCodes = await PromoCode.find()
      .populate("applicableCategories", "name slug")
      .populate("applicableProducts", "name price")
      .sort({ createdAt: -1 });

    res.json(promoCodes);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch promo codes", details: err.message });
  }
};

/**
 * Get specific promo code details (admin)
 */
const getPromoCode = async (req, res) => {
  try {
    const { code } = req.params;
    const promoCode = await PromoCode.findOne({ code: code.toUpperCase() })
      .populate("applicableCategories", "name slug")
      .populate("applicableProducts", "name price");

    if (!promoCode) {
      return res.status(404).json({ error: "Promo code not found" });
    }

    res.json(promoCode);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch promo code", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

/**
 * Update promo code details (admin)
 */
const updatePromoCode = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      code,
      discountType,
      discountValue,
      maxDiscountValue,
      minCartValue,
      maxUses,
      maxUsesPerUser,
      startDate,
      endDate,
      description,
      applicableCategories,
      applicableProducts,
    } = req.body;

    const promoCode = await PromoCode.findByIdAndUpdate(
      id,
      {
        code: code ? code.toUpperCase() : undefined,
        discountType,
        discountValue,
        maxDiscountValue,
        minCartValue,
        maxUses,
        maxUsesPerUser,
        startDate,
        endDate,
        description,
        applicableCategories,
        applicableProducts,
      },
      { new: true, runValidators: true }
    );

    if (!promoCode) {
      return res.status(404).json({ error: "Promo code not found" });
    }

    res.json(promoCode);
  } catch (err) {
    res.status(400).json({ error: "Failed to update promo code", details: err.message });
  }
};

/**
 * Toggle promo code ON/OFF (admin)
 */
const togglePromoCode = async (req, res) => {
  try {
    const { id } = req.params;

    const promoCode = await PromoCode.findByIdAndUpdate(
      id,
      { isActive: { $not: "$isActive" } },
      { new: true }
    );

    if (!promoCode) {
      return res.status(404).json({ error: "Promo code not found" });
    }

    res.json({
      message: `Promo code is now ${promoCode.isActive ? "active" : "inactive"}`,
      promoCode,
    });
  } catch (err) {
    res.status(400).json({ error: "Failed to toggle promo code", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// VALIDATE AT CHECKOUT
// ─────────────────────────────────────────────────────────────

/**
 * Validate and apply promo code at checkout (customer)
 */
const validatePromoCode = async (req, res) => {
  try {
    const { code, cartTotal, userId } = req.body;

    if (!code) {
      return res.status(400).json({ error: "Promo code required" });
    }

    const promoCode = await PromoCode.findOne({ code: code.toUpperCase() });

    if (!promoCode) {
      return res.status(404).json({ error: "Invalid promo code" });
    }

    // Check if promo is active
    if (!promoCode.isActive) {
      return res.status(400).json({ error: "Promo code is no longer active" });
    }

    // Check date validity
    const now = new Date();
    if (now < new Date(promoCode.startDate) || now > new Date(promoCode.endDate)) {
      return res.status(400).json({ error: "Promo code has expired" });
    }

    // Check usage limits
    if (promoCode.maxUses !== -1 && promoCode.usedCount >= promoCode.maxUses) {
      return res.status(400).json({ error: "Promo code usage limit exceeded" });
    }

    // Check per-user usage
    if (userId && promoCode.maxUsesPerUser > 0) {
      const userUsageCount = promoCode.usedByUsers.filter(
        (u) => u.userId && u.userId.toString() === userId
      ).length;

      if (userUsageCount >= promoCode.maxUsesPerUser) {
        return res.status(400).json({ error: "You have reached the usage limit for this code" });
      }
    }

    // Check minimum cart value
    if (cartTotal < promoCode.minCartValue) {
      return res.status(400).json({
        error: `Minimum cart value of $${promoCode.minCartValue} required`,
      });
    }

    // Calculate discount
    let discountAmount = 0;
    if (promoCode.discountType === "percentage") {
      discountAmount = (cartTotal * promoCode.discountValue) / 100;
      if (promoCode.maxDiscountValue) {
        discountAmount = Math.min(discountAmount, promoCode.maxDiscountValue);
      }
    } else {
      discountAmount = promoCode.discountValue;
    }

    res.json({
      valid: true,
      code: promoCode.code,
      discountType: promoCode.discountType,
      discountValue: promoCode.discountValue,
      discountAmount: discountAmount,
      finalTotal: Math.max(0, cartTotal - discountAmount),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to validate promo code", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// REPORTS & ANALYTICS
// ─────────────────────────────────────────────────────────────

/**
 * Get promo code usage statistics (admin)
 */
const getPromoReport = async (req, res) => {
  try {
    const promoCodes = await PromoCode.find()
      .sort({ usedCount: -1 })
      .lean() // Optimize: return plain objects for report
      .select('code discountType discountValue isActive usedCount startDate endDate');

    const stats = promoCodes.map((promo) => ({
      code: promo.code,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      isActive: promo.isActive,
      usedCount: promo.usedCount,
      maxUses: promo.maxUses,
      usagePercentage:
        promo.maxUses !== -1 ? Math.round((promo.usedCount / promo.maxUses) * 100) : "Unlimited",
      totalUsers: promo.usedByUsers.length,
      createdAt: promo.createdAt,
      endDate: promo.endDate,
    }));

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch promo report", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

/**
 * Delete promo code (admin)
 */
const deletePromoCode = async (req, res) => {
  try {
    const { id } = req.params;

    const promoCode = await PromoCode.findByIdAndDelete(id);

    if (!promoCode) {
      return res.status(404).json({ error: "Promo code not found" });
    }

    res.json({ message: "Promo code deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete promo code", details: err.message });
  }
};

module.exports = {
  createPromoCode,
  getAllPromoCodes,
  getPromoCode,
  updatePromoCode,
  togglePromoCode,
  validatePromoCode,
  getPromoReport,
  deletePromoCode,
};
