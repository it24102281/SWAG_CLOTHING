const express = require('express');
const router = express.Router();
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productsController');
const {
  validateMongoIdParam,
  validateProductCreate,
  validateProductUpdate,
} = require('../middleware/requestValidation');

// GET /api/products - Fetch all products
router.get('/', getAllProducts);

// GET /api/products/:id - Fetch single product
router.get('/:id', validateMongoIdParam, getProductById);

// POST /api/products - Create new product
router.post('/', validateProductCreate, createProduct);

// PUT /api/products/:id - Update product
router.put('/:id', validateMongoIdParam, validateProductUpdate, updateProduct);

// DELETE /api/products/:id - Delete product
router.delete('/:id', validateMongoIdParam, deleteProduct);

module.exports = router;
