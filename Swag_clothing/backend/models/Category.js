// models/Category.js
// MVC Layer: Model – Defines the structure of Product Categories in MongoDB

const mongoose = require("mongoose");

/**
 * Category Schema
 * Organizes products into categories (e.g., Men, Women, Accessories).
 * Supports hierarchy (parent/child category structure).
 * Admin can add, edit, delete, and reorder categories via drag-drop UI.
 */
const categorySchema = new mongoose.Schema(
  {
    // Category name (e.g., "Men's Clothing", "Women's Accessories")
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    // URL-friendly slug for routing (e.g., "mens-clothing")
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },

    // Detailed description of the category
    description: {
      type: String,
      trim: true,
      default: "",
    },

    // Category icon/image URL
    icon: {
      type: String,
      default: "",
    },

    // Base64 encoded image or path
    image: {
      type: String,
      default: "",
    },

    // Parent category ID (for nested/hierarchical categories)
    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },

    // Display order in navigation/sidebar
    displayOrder: {
      type: Number,
      default: 0,
    },

    // Color or visual indicator for the category
    color: {
      type: String,
      default: "#000000",
    },

    // Is this category visible to customers?
    isActive: {
      type: Boolean,
      default: true,
    },

    // Virtual field for counting products (computed in controller)
    // Product count is calculated from Cloth.js aggregate, not stored here
  },
  {
    timestamps: true, // adds createdAt and updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: count of products in this category (populated in controller)
categorySchema.virtual("productCount").get(function () {
  return this._productCount || 0;
});

// ===== DATABASE INDEXES =====
// Note: slug has unique: true which already creates an index, so we don't duplicate it here
// Only add indexes for non-unique fields and compound indexes
categorySchema.index({ isActive: 1 }); // For filtering active categories
categorySchema.index({ displayOrder: 1 }); // For sorting categories by display order
categorySchema.index({ parentCategory: 1 }); // For finding subcategories
categorySchema.index({ isActive: 1, displayOrder: 1 }); // Compound index for navigation queries

module.exports = mongoose.model("Category", categorySchema);
