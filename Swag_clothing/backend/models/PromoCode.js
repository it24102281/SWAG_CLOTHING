// models/PromoCode.js
// MVC Layer: Model – Defines the structure of Promo Codes in MongoDB

const mongoose = require("mongoose");

/**
 * PromoCode Schema
 * Manages promo codes that customers can apply at checkout.
 * Admin can create, update status (ON/OFF), delete, and track usage.
 */
const promoCodeSchema = new mongoose.Schema(
  {
    // The promo code string (e.g., "SAVE20", "WELCOME10")
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
    },

    // Discount type: flat amount or percentage
    discountType: {
      type: String,
      enum: ["flat", "percentage"],
      required: true,
    },

    // Discount value (e.g., 20 for 20% or 20 for $20 off)
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },

    // Maximum discount cap (optional, for percentage-based discounts)
    maxDiscountValue: {
      type: Number,
      default: null,
    },

    // Minimum cart value required to use this code
    minCartValue: {
      type: Number,
      default: 0,
    },

    // Toggle: is this promo code active/usable?
    isActive: {
      type: Boolean,
      default: true,
    },

    // Total uses allowed (-1 = unlimited)
    maxUses: {
      type: Number,
      default: -1,
    },

    // Current usage count
    usedCount: {
      type: Number,
      default: 0,
    },

    // Track per-user usage (prevent same user using code multiple times)
    maxUsesPerUser: {
      type: Number,
      default: 1,
    },

    // Validity dates
    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    // Description for admin reference
    description: {
      type: String,
      trim: true,
      default: "",
    },

    // Applicable product categories (empty = all products)
    applicableCategories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Category",
      },
    ],

    // Applicable products (empty = all products)
    applicableProducts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Cloth",
      },
    ],

    // Users who have used this code (for tracking per-user limits)
    usedByUsers: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        usedAt: {
          type: Date,
          default: Date.now,
        },
        orderValue: {
          type: Number,
          default: 0,
        },
      },
    ],
  },
  {
    timestamps: true, // adds createdAt and updatedAt
  }
);

module.exports = mongoose.model("PromoCode", promoCodeSchema);
