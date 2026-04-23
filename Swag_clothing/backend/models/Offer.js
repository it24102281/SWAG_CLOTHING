// models/Offer.js
// MVC Layer: Model – Defines the structure of Offers/Promotions in MongoDB

const mongoose = require("mongoose");

/**
 * Offer Schema
 * Supports 4 discount types:
 *  1. SPECIFIC_ITEM  – flat or percentage off a specific product
 *  2. ALL_ITEMS      – discount applied to all items (e.g., Christmas sale)
 *  3. BUY_X_GET_Y    – buy X quantity, get Y free
 *  4. THRESHOLD      – spend X amount, get flat/percentage off
 *
 * Business rules (enforced in controller):
 *  - If ALL_ITEMS is active, no other offer type can be active
 *  - THRESHOLD and BUY_X_GET_Y can be active together
 *  - But if THRESHOLD is active, ALL_ITEMS cannot be on
 */
const offerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    title: {
      type: String,
      trim: true,
      default: "",
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    // 4 supported offer types
    offerType: {
      type: String,
      enum: ["SPECIFIC", "ALL", "BUY_X_GET_Y", "THRESHOLD"],
      required: true,
    },

    type: {
      type: String,
      trim: true,
      default: "SPECIFIC",
    },

    // Flat (fixed amount) or Percentage
    discountType: {
      type: String,
      enum: ["PERCENTAGE", "FLAT"],
      default: "PERCENTAGE",
    },

    // The value of the discount (e.g., 10 = $10 off or 10%)
    discountValue: {
      type: Number,
      default: 0,
    },

    // For SPECIFIC_ITEM: which product IDs the offer applies to
    linkedProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Cloth",
      },
    ],

    targetProductIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Cloth",
      },
    ],

    // For BUY_X_GET_Y
    buyXQuantity: {
      type: Number,
      default: 0,
    },
    getYQuantity: {
      type: Number,
      default: 0,
    },

    buyQuantity: {
      type: Number,
      default: 0,
    },
    getQuantity: {
      type: Number,
      default: 0,
    },

    // For THRESHOLD: minimum cart total to unlock discount
    thresholdAmount: {
      type: Number,
      default: 0,
    },

    // Promo/Coupon code customers enter at checkout
    promoCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    // Toggle offer on/off without deleting it
    isActive: {
      type: Boolean,
      default: true,
    },

    // Validity window
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// ===== DATABASE INDEXES =====
// Add indexes for frequently queried fields to improve performance
offerSchema.index({ isActive: 1 }); // For filtering active offers
offerSchema.index({ offerType: 1 }); // For filtering by offer type
offerSchema.index({ createdAt: -1 }); // For sorting by newest first
offerSchema.index({ endDate: 1 }); // For finding expired offers
offerSchema.index({ isActive: 1, offerType: 1 }); // Compound index for active offers of specific type
offerSchema.index({ promoCode: 1 }); // For looking up promo codes

offerSchema.pre("validate", function syncLinkedProducts(next) {
  const toObjectIdString = (value) => String(value);

  this.name = this.name || this.title || "Untitled Offer";
  this.title = this.title || this.name;

  const normalizedOfferType = String(this.offerType || this.type || "SPECIFIC")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  if (normalizedOfferType === "SPECIFIC_ITEM") {
    this.offerType = "SPECIFIC";
  } else if (normalizedOfferType === "ALL_ITEMS") {
    this.offerType = "ALL";
  } else if (["SPECIFIC", "ALL", "BUY_X_GET_Y", "THRESHOLD"].includes(normalizedOfferType)) {
    this.offerType = normalizedOfferType;
  } else {
    this.offerType = "SPECIFIC";
  }
  this.type = this.offerType;

  const normalizedDiscountType = String(this.discountType || "PERCENTAGE").trim().toUpperCase();
  this.discountType = normalizedDiscountType === "FLAT" || normalizedDiscountType === "FIXED" ? "FLAT" : "PERCENTAGE";

  const target = Array.isArray(this.targetProductIds) ? this.targetProductIds : [];
  const linked = Array.isArray(this.linkedProducts) ? this.linkedProducts : [];

  if (target.length === 0 && linked.length > 0) {
    this.targetProductIds = linked;
  }

  if (linked.length === 0 && target.length > 0) {
    this.linkedProducts = target;
  }

  if (Array.isArray(this.targetProductIds) && Array.isArray(this.linkedProducts)) {
    const merged = Array.from(
      new Map(
        [...this.targetProductIds, ...this.linkedProducts]
          .filter(Boolean)
          .map((value) => [toObjectIdString(value), value])
      ).values()
    );
    this.targetProductIds = merged;
    this.linkedProducts = merged;
  }

  this.buyXQuantity = Number(this.buyXQuantity || this.buyQuantity || 0);
  this.getYQuantity = Number(this.getYQuantity || this.getQuantity || 0);
  this.buyQuantity = this.buyXQuantity;
  this.getQuantity = this.getYQuantity;

  next();
});

module.exports = mongoose.model("Offer", offerSchema);
