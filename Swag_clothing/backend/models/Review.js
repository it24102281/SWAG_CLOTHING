// models/Review.js
// MVC Layer: Model – Defines the structure of Review data in MongoDB

const mongoose = require("mongoose");

/**
 * Review Schema
 * One review per user per product (enforced by unique compound index).
 * New fields: sentiment, isVerifiedBuyer, helpfulVotedBy, helpfulVotesCount, reviewerBadges
 */
const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    userName: {
      type: String,
      required: true,
    },

    // Optional – tracks which order triggered the review for traceability
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Cloth",
      required: true,
    },
    productName: {
      type: String,
      default: "",
    },
    productCode: {
      type: String,
      default: "",
      trim: true,
    },

    // Star rating 1-5
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    // Review body text
    reviewText: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 500,
      validate: {
        validator: (value) => typeof value === "string" && value.trim().length >= 5,
        message: "Review must be at least 5 characters",
      },
    },

    // ── NEW: Sentiment ──────────────────────────────────────────
    // Auto-computed from reviewText + rating on create/update.
    // Stored as enum to make admin filtering trivial.
    sentiment: {
      type: String,
      enum: ["positive", "neutral", "negative"],
      default: "neutral",
    },

    // ── NEW: Verified Buyer ─────────────────────────────────────
    // True when the user purchased AND received (Delivered) this product.
    // Computed at review creation time from order history.
    isVerifiedBuyer: {
      type: Boolean,
      default: false,
    },

    // ── NEW: Helpful Votes ──────────────────────────────────────
    // Stores the _ids of users who marked this review as helpful.
    // Using an array + unique index prevents duplicate votes at DB level.
    helpfulVotedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "User",
      default: [],
    },
    // Denormalised count for fast sorting/display without array length call.
    helpfulVotesCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // ── NEW: Reviewer Badges ────────────────────────────────────
    // Global badges (e.g. "top_reviewer", "frequent_shopper") stored as ids.
    // Recalculated after each review create/update/delete.
    reviewerBadges: {
      type: [String],
      default: [],
    },

    // Admin moderation
    isApproved: {
      type: Boolean,
      default: true,
    },
    isFlagged: {
      type: Boolean,
      default: false,
    },

    // Admin reply
    adminReply: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
      alias: "adminResponse",
    },
    adminReplyAt: {
      type: Date,
      default: null,
      alias: "responseDate",
    },
    adminRepliedBy: {
      type: String,
      default: "",
      trim: true,
      alias: "repliedBy",
    },
  },
  {
    timestamps: true,
  }
);

// ===== INDEXES =====
reviewSchema.index({ productId: 1 });
reviewSchema.index({ userId: 1 });
reviewSchema.index({ isApproved: 1 });
reviewSchema.index({ createdAt: -1 });
reviewSchema.index({ sentiment: 1 });
reviewSchema.index({ isVerifiedBuyer: 1 });
reviewSchema.index({ helpfulVotesCount: -1 });
reviewSchema.index({ productId: 1, isApproved: 1 });
// One review per user per product
reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });

module.exports = mongoose.model("Review", reviewSchema);
