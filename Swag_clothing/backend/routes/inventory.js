const express = require('express');
const router = express.Router();
const inventoryController = require('../controllers/inventoryController');
const {
	validateMongoIdParam,
	validateInventoryCreate,
	validateInventoryUpdate,
} = require('../middleware/requestValidation');

/**
 * @route   GET /api/inventory
 * @desc    Get all inventory items with pagination and filters
 * @query   page, limit, productId, size, color, isLowStock, isOutOfStock
 * @access  Public
 */
router.get('/', inventoryController.getAllInventory);

/**
 * @route   GET /api/inventory/product/:productId
 * @desc    Get all inventory items for a specific product
 * @params  productId - Product/Cloth ID
 * @access  Public
 */
router.get('/product/:productId', inventoryController.getInventoryByProductId);

/**
 * @route   GET /api/inventory/:id
 * @desc    Get inventory item by ID
 * @params  id - Inventory ID
 * @access  Public
 */
router.get('/:id', validateMongoIdParam, inventoryController.getInventoryById);

/**
 * @route   POST /api/inventory
 * @desc    Create new inventory item
 * @body    { productId, sku, size, color, quantity, reorderLevel, location, notes }
 * @access  Public
 */
router.post('/', validateInventoryCreate, inventoryController.createInventory);

/**
 * @route   PUT /api/inventory/:id
 * @desc    Update inventory item
 * @params  id - Inventory ID
 * @body    { size, color, quantity, reorderLevel, location, notes }
 * @access  Public
 */
router.put('/:id', validateMongoIdParam, validateInventoryUpdate, inventoryController.updateInventory);

/**
 * @route   DELETE /api/inventory/:id
 * @desc    Delete inventory item
 * @params  id - Inventory ID
 * @access  Public
 */
router.delete('/:id', validateMongoIdParam, inventoryController.deleteInventory);

module.exports = router;
