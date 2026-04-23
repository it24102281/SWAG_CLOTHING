// models/Cloth.js (expanded for MVC Inventory Management)
// MVC Layer: Model – Full product/inventory schema

const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, default: "" },
    alt: { type: String, default: "" },
  },
  { _id: false }
);

const sizeGuideSchema = new mongoose.Schema(
  {
    size: { type: String, required: true },
    chest: { type: String, default: "" },
    waist: { type: String, default: "" },
    length: { type: String, default: "" },
    fit: { type: String, default: "" },
    notes: { type: String, default: "" },
  },
  { _id: false }
);

/**
 * Product Variant – size + color combination
 * Auto-generated from size selections and colors
 */
const variantSchema = new mongoose.Schema({
  size: { type: String, default: "" },
  color: { type: String, default: "" },
  stock: { type: Number, default: 0 },
});

const clothSchema = new mongoose.Schema(
  {
    // Basic product info
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    subtitle: { type: String, default: "", trim: true },
    price: {
      type: Number,
      required: true,
      min: 0.01,
      max: 1000000,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },

    // Auto-generated product identifier: CAT-BRAND-0001
    productId: {
      type: String,
      unique: true,
      default: "",
    },

    // Category and brand for filtering and ID generation
    category: {
      type: String,
      default: "General",
      trim: true,
    },

    // Reference to Category document (for hierarchical organization)
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },

    brand: {
      type: String,
      default: "SWAG",
      trim: true,
      maxlength: 50,
    },

    // Detailed merchandising content for product pages
    images: {
      type: [imageSchema],
      default: [],
    },

    colors: {
      type: [String],
      default: [],
    },

    sizeGuide: {
      type: [sizeGuideSchema],
      default: [],
    },

    details: {
      type: [String],
      default: [],
    },

    fabricCare: {
      type: [String],
      default: [],
    },

    shippingReturns: {
      type: [String],
      default: [],
    },

    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // Gender selection (array of multiple genders)
    genders: {
      type: [String],
      enum: ["Men", "Women", "Unisex", "Kids", "Male", "Female"],
      default: ["Unisex"],
    },

    // Product category/categories (array of strings)
    categories: {
      type: [String],
      default: [],
      enum: ["Shirt", "T-shirt", "Dress", "Jacket", "Pants", "Shorts", "Skirt", "Hoodie", "Sweater", "Accessories", "Activewear", "Casual", "Formal", "Others"],
    },

    // Sizes available: S, M, L, XL, XXL, REGULAR_FIT
    sizes: {
      type: [String],
      enum: ["XS", "S", "M", "L", "XL", "XXL"],
      default: [],
    },

    // Product variants (size + color combinations)
    variants: {
      type: [variantSchema],
      default: [],
    },

    // Overall stock count
    stock: {
      type: Number,
      default: 0,
    },

    // Primary inventory quantity field used for low-stock monitoring
    quantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Image storage: base64 or URL
    image: { type: String, default: "" },

    // File upload path data (for multer uploads)
    imageUrl: { type: String, default: "" },
    imagePath: { type: String, default: "" },
    imageMode: {
      type: String,
      enum: ["original", "cropped"],
      default: "original",
    },
    imagePreset: {
      type: String,
      default: "original",
    },

    // Admin labels
    isFeatured: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    
    // Discount/Offer percentage
    discount: { type: Number, default: 0, min: 0, max: 100 },

    // isOutOfStock: derived from stock, but can be manually set
    isOutOfStock: { type: Boolean, default: false },

    // Track how many times this product has been ordered (for top sellers)
    totalSold: { type: Number, default: 0 },
  },
  {
    timestamps: true, // createdAt + updatedAt
  }
);

// ===== DATABASE INDEXES =====
// Add indexes for frequently queried fields to improve performance
clothSchema.index({ createdAt: -1 }); // For sorting by newest first
clothSchema.index({ category: 1 }); // For filtering by legacy category
clothSchema.index({ categories: 1 }); // For filtering by new categories array
clothSchema.index({ genders: 1 }); // For filtering by genders
clothSchema.index({ gender: 1 }); // For filtering by legacy gender (backward compatibility)
clothSchema.index({ brand: 1 }); // For filtering by brand
clothSchema.index({ stock: 1 }); // For stock queries
clothSchema.index({ isFeatured: 1 }); // For featured products
clothSchema.index({ isBestSeller: 1 }); // For best sellers
clothSchema.index({ isActive: 1 }); // For active catalog filtering
clothSchema.index({ ratingAverage: -1, reviewCount: -1 }); // For ranking by social proof
clothSchema.index({ createdAt: -1, stock: 1 }); // Compound index for common queries

// Keep stock and quantity synchronized for backward compatibility.
clothSchema.pre("save", function (next) {
  if (this.image && (!Array.isArray(this.images) || this.images.length === 0)) {
    this.images = [{ url: this.image, alt: this.name || "Product image" }];
  }
  if ((!this.image || !String(this.image).trim()) && Array.isArray(this.images) && this.images.length > 0) {
    this.image = this.images[0]?.url || "";
  }

  if (this.isModified("quantity") && !this.isModified("stock")) {
    this.stock = this.quantity;
  }
  if (this.isModified("stock") && !this.isModified("quantity")) {
    this.quantity = this.stock;
  }
  this.isOutOfStock = (this.quantity ?? this.stock ?? 0) <= 0;
  next();
});

clothSchema.virtual("featured")
  .get(function () {
    return this.isFeatured;
  })
  .set(function (value) {
    this.isFeatured = Boolean(value);
  });

clothSchema.virtual("bestSeller")
  .get(function () {
    return this.isBestSeller;
  })
  .set(function (value) {
    this.isBestSeller = Boolean(value);
  });

clothSchema.set("toJSON", { virtuals: true });
clothSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Cloth", clothSchema);
