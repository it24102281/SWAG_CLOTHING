// routes/offers.js (NEW MVC Route)
// MVC Layer: Route – Maps HTTP verbs + paths to Offer Controller methods

const express = require("express");
const router = express.Router();
const {
  createOffer,
  getAllOffers,
  getActiveOffers,
  updateOffer,
  deleteOffer,
  validatePromoCode,
  getOfferReport,
  getMonthlyOfferReport,
  getPublicOffers,
  searchOfferProducts,
  getOfferById,
} = require("../controllers/offerController");
const {
  validateMongoIdParam,
  validateOfferCreate,
  validateOfferUpdate,
  validatePromoCodeRequest,
} = require('../middleware/requestValidation');

// GET /api/offers/report – Offer summary report
router.get("/report", getOfferReport);

// GET /api/offers/monthly – Monthly offer performance report
router.get("/monthly", getMonthlyOfferReport);

// GET /api/offers/active – Active offers only (for customer checkout)
router.get("/active", getActiveOffers);

// GET /api/offers/public – Public customer offers with linked products
router.get("/public", getPublicOffers);

// GET /api/admin/offers/products/search?q=... – Search inventory/product catalog for offer linking
router.get("/products/search", searchOfferProducts);

// GET /api/offers – Public offers feed
// GET /api/admin/offers – Admin offers list
router.get("/", (req, res) => {
  if (String(req.baseUrl || "").includes("/admin/offers")) {
    return getAllOffers(req, res);
  }
  return getPublicOffers(req, res);
});

// POST /api/offers – Create a new offer (admin)
router.post("/", validateOfferCreate, createOffer);

// POST /api/offers/validate-promo – Validate promo code at checkout
router.post("/validate-promo", validatePromoCodeRequest, validatePromoCode);

// GET /api/offers/:id – Offer detail with populated linked products
router.get("/:id", validateMongoIdParam, getOfferById);

// PUT /api/offers/:id – Edit offer (discount, validity, active toggle)
router.put("/:id", validateMongoIdParam, validateOfferUpdate, updateOffer);

// DELETE /api/offers/:id – Delete expired/invalid offer
router.delete("/:id", validateMongoIdParam, deleteOffer);

module.exports = router;
