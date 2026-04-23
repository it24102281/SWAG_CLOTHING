const express = require('express');
const router = express.Router();
const Cloth = require('../models/Cloth');
const Order = require('../models/Order');

/**
 * GET /api/qr/product/:productId
 * Public endpoint for scanning QR codes
 * Returns product details with order count and stock status
 */
router.get('/product/:productId', async (req, res) => {
  try {
    const { productId } = req.params;

    // Fetch product details
    const product = await Cloth.findById(productId).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Count total orders for this product
    const orderCount = await Order.countDocuments({
      'items.productId': productId,
    });

    // Determine stock status
    const stock = product.quantity ?? product.stock ?? 0;
    const isAvailable = stock > 0;

    res.json({
      success: true,
      data: {
        _id: product._id,
        productId: product.productId,
        name: product.name,
        price: product.price,
        image: product.imageUrl || product.image || '',
        stock: stock,
        isAvailable: isAvailable,
        stockStatus: stock > 10 ? 'In Stock' : stock > 0 ? 'Low Stock' : 'Out of Stock',
        totalOrders: orderCount,
        category: product.category || 'General',
        description: product.description || '',
        discount: product.discount || 0,
      },
    });
  } catch (error) {
    console.error('❌ QR Code fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * GET /api/qr/code/:productId
 * Returns QR code data URL (for direct QR generation)
 */
router.get('/code/:productId', async (req, res) => {
  try {
    const { productId } = req.params;

    // Verify product exists
    const product = await Cloth.findById(productId).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    // Generate QR code URL pointing to product details page
    const qrCodeUrl = `http://localhost:5001/api/qr/product/${productId}`;

    res.json({
      success: true,
      data: {
        productId: productId,
        productName: product.name,
        qrUrl: qrCodeUrl,
        scanUrl: `http://localhost:3000/scan/${productId}`,
      },
    });
  } catch (error) {
    console.error('❌ QR Code generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate QR code',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

module.exports = router;
