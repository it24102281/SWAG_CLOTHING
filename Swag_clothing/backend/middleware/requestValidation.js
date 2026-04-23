const { body, param, validationResult } = require('express-validator');
const {
  validateRating,
  validateReviewText,
  normalizeReviewText,
} = require('../utils/reviewValidation');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) {
    return next();
  }

  return res.status(400).json({
    success: false,
    message: 'Validation failed',
    errors: errors.array().map((error) => ({
      field: error.path,
      message: error.msg,
      value: error.value,
    })),
  });
};

const validateMongoIdParam = [
  param('id').isMongoId().withMessage('Invalid MongoDB ID format'),
  handleValidationErrors,
];

const validateProductCreate = [
  body('name').trim().notEmpty().withMessage('name is required'),
  body('category').trim().notEmpty().withMessage('category is required'),
  body('price').isFloat({ min: 0 }).withMessage('price must be a number greater than or equal to 0'),
  handleValidationErrors,
];

const validateProductUpdate = [
  body('name').optional().trim().notEmpty().withMessage('name cannot be empty'),
  body('category').optional().trim().notEmpty().withMessage('category cannot be empty'),
  body('price').optional().isFloat({ min: 0 }).withMessage('price must be a number greater than or equal to 0'),
  handleValidationErrors,
];

const validateUserCreate = [
  body('name').trim().notEmpty().withMessage('name is required'),
  body('email').trim().isEmail().withMessage('valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('password must be at least 6 characters'),
  handleValidationErrors,
];

const validateUserUpdate = [
  body('name').optional().trim().notEmpty().withMessage('name cannot be empty'),
  body('email').optional().trim().isEmail().withMessage('email must be valid'),
  handleValidationErrors,
];

const validateOrderCreate = [
  body('customerName').optional().trim().notEmpty().withMessage('customerName cannot be empty'),
  body('customerEmail').optional().trim().isEmail().withMessage('customerEmail must be valid'),
  body('customerPhone').optional().trim().notEmpty().withMessage('customerPhone cannot be empty'),
  body('shippingAddress').optional().trim().notEmpty().withMessage('shippingAddress cannot be empty'),
  body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
  body('items.*.productName').optional().trim().notEmpty().withMessage('productName cannot be empty'),
  body('items.*.quantity').optional().isInt({ min: 1 }).withMessage('quantity must be at least 1'),
  body('items.*.price').optional().isFloat({ min: 0 }).withMessage('price must be greater than or equal to 0'),
  body('paymentMethod').trim().notEmpty().withMessage('paymentMethod is required'),
  handleValidationErrors,
];

const validateOrderStatusUpdate = [
  body('status').trim().notEmpty().withMessage('status is required'),
  handleValidationErrors,
];

const validateOrderPaymentUpdate = [
  body('status').optional().trim().notEmpty().withMessage('status cannot be empty'),
  body('paymentStatus').optional().trim().notEmpty().withMessage('paymentStatus cannot be empty'),
  handleValidationErrors,
];

const validateOrderTrackingUpdate = [
  body('trackingStatus').trim().notEmpty().withMessage('trackingStatus is required'),
  body('updatedBy').optional().trim().notEmpty().withMessage('updatedBy cannot be empty'),
  handleValidationErrors,
];

const validateOrderNoteCreate = [
  body('note').trim().notEmpty().withMessage('note is required'),
  body('addedBy').optional().trim().notEmpty().withMessage('addedBy cannot be empty'),
  handleValidationErrors,
];

const validateReviewCreate = [
  body('productId').optional().trim(),
  body('productName').optional().trim(),
  body('rating').custom((value) => {
    const result = validateRating(value);
    if (!result.valid) {
      throw new Error(result.message);
    }
    return true;
  }),
  body('reviewText')
    .customSanitizer((value) => normalizeReviewText(value).trimmedText)
    .custom((value) => {
      const result = validateReviewText(value);
      if (!result.valid) {
        throw new Error(result.message);
      }
      return true;
    }),
  handleValidationErrors,
];

const validateReviewUpdate = [
  body('rating').optional().custom((value) => {
    const result = validateRating(value);
    if (!result.valid) {
      throw new Error(result.message);
    }
    return true;
  }),
  body('reviewText')
    .optional()
    .customSanitizer((value) => normalizeReviewText(value).trimmedText)
    .custom((value) => {
      const result = validateReviewText(value);
      if (!result.valid) {
        throw new Error(result.message);
      }
      return true;
    }),
  handleValidationErrors,
];

const validateOfferCreate = [
  body('name').optional().trim().notEmpty().withMessage('name cannot be empty'),
  body('title').optional().trim().notEmpty().withMessage('title cannot be empty'),
  body('type').optional().trim().notEmpty().withMessage('type cannot be empty'),
  body('offerType').optional().trim().notEmpty().withMessage('offerType cannot be empty'),
  body('offerType').optional().isIn(['SPECIFIC', 'ALL', 'BUY_X_GET_Y', 'THRESHOLD', 'SPECIFIC_ITEM', 'ALL_ITEMS']).withMessage('offerType is invalid'),
  body('discountType').optional().isIn(['PERCENTAGE', 'FLAT', 'percentage', 'flat', 'fixed']).withMessage('discountType is invalid'),
  body('discountValue').isFloat({ min: 0 }).withMessage('discountValue must be greater than or equal to 0'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid date'),
  body('expiryDate').optional().isISO8601().withMessage('expiryDate must be a valid date'),
  handleValidationErrors,
];

const validateOfferUpdate = [
  body('title').optional().trim().notEmpty().withMessage('title cannot be empty'),
  body('name').optional().trim().notEmpty().withMessage('name cannot be empty'),
  body('offerType').optional().isIn(['SPECIFIC', 'ALL', 'BUY_X_GET_Y', 'THRESHOLD', 'SPECIFIC_ITEM', 'ALL_ITEMS']).withMessage('offerType is invalid'),
  body('discountType').optional().isIn(['PERCENTAGE', 'FLAT', 'percentage', 'flat', 'fixed']).withMessage('discountType is invalid'),
  body('discountValue').optional().isFloat({ min: 0 }).withMessage('discountValue must be greater than or equal to 0'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid date'),
  body('expiryDate').optional().isISO8601().withMessage('expiryDate must be a valid date'),
  handleValidationErrors,
];

const validatePromoCodeRequest = [
  body('promoCode').trim().notEmpty().withMessage('promoCode is required'),
  body('cartTotal').isFloat({ min: 0 }).withMessage('cartTotal must be greater than or equal to 0'),
  handleValidationErrors,
];

const validateInventoryCreate = [
  body('productId').isMongoId().withMessage('valid productId is required'),
  body('sku').trim().notEmpty().withMessage('sku is required'),
  body('size').trim().notEmpty().withMessage('size is required'),
  body('color').trim().notEmpty().withMessage('color is required'),
  body('quantity').isInt({ min: 0 }).withMessage('quantity must be an integer greater than or equal to 0'),
  body('reorderLevel').optional().isInt({ min: 0 }).withMessage('reorderLevel must be an integer greater than or equal to 0'),
  handleValidationErrors,
];

const validateInventoryUpdate = [
  body('quantity').optional().isInt({ min: 0 }).withMessage('quantity must be an integer greater than or equal to 0'),
  body('reorderLevel').optional().isInt({ min: 0 }).withMessage('reorderLevel must be an integer greater than or equal to 0'),
  body('size').optional().trim().notEmpty().withMessage('size cannot be empty'),
  body('color').optional().trim().notEmpty().withMessage('color cannot be empty'),
  handleValidationErrors,
];

module.exports = {
  validateMongoIdParam,
  validateProductCreate,
  validateProductUpdate,
  validateUserCreate,
  validateUserUpdate,
  validateOrderCreate,
  validateOrderStatusUpdate,
  validateOrderPaymentUpdate,
  validateOrderTrackingUpdate,
  validateOrderNoteCreate,
  validateReviewCreate,
  validateReviewUpdate,
  validateOfferCreate,
  validateOfferUpdate,
  validatePromoCodeRequest,
  validateInventoryCreate,
  validateInventoryUpdate,
};
