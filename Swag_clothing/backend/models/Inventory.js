const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Cloth',
      required: [true, 'Product ID is required'],
      index: true,
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    size: {
      type: String,
      required: [true, 'Size is required'],
      enum: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
    },
    color: {
      type: String,
      required: [true, 'Color is required'],
      trim: true,
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      default: 0,
      min: [0, 'Quantity cannot be negative'],
    },
    reorderLevel: {
      type: Number,
      required: [true, 'Reorder level is required'],
      default: 10,
      min: [0, 'Reorder level cannot be negative'],
    },
    isLowStock: {
      type: Boolean,
      default: false,
    },
    isOutOfStock: {
      type: Boolean,
      default: false,
    },
    lastRestockedAt: {
      type: Date,
      default: null,
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook to update stock status
inventorySchema.pre('save', function (next) {
  this.isLowStock = this.quantity <= this.reorderLevel && this.quantity > 0;
  this.isOutOfStock = this.quantity === 0;
  next();
});

// Index for efficient queries
inventorySchema.index({ productId: 1, size: 1, color: 1 });

const Inventory = mongoose.model('Inventory', inventorySchema);

module.exports = Inventory;
