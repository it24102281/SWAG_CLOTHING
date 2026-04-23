// routes/reviews.js
// MVC Layer: Route – Maps HTTP verbs + paths to Review Controller methods

const express = require("express");
const router = express.Router();
const {
  createReview,
  getAllReviews,
  getReviewById,
  getProductReviews,
  updateReview,
  deleteReview,
  moderateReview,
  replyToReview,
  getEligibility,
  toggleHelpfulVote,
} = require("../controllers/reviewController");
const { protect, adminOnly } = require("../middleware/authMiddleware");
const {
  validateMongoIdParam,
  validateReviewCreate,
  validateReviewUpdate,
} = require("../middleware/requestValidation");

// ── Public / Admin ────────────────────────────────────────────
// GET /api/reviews – All reviews (admin dashboard)
router.get("/", getAllReviews);

// ── Product reviews (public – optional auth for hasVotedHelpful) ──
// GET /api/reviews/product/:productId
// Uses optional protect: pass token if available, still works without it.
const optionalProtect = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return protect(req, res, next);
  }
  next();
};

router.get("/product/:productId", optionalProtect, getProductReviews);

// ── Eligibility (customer, JWT required) ─────────────────────
// GET /api/reviews/eligibility/:productId
router.get("/eligibility/:productId", protect, getEligibility);

// ── Single review ─────────────────────────────────────────────
// GET /api/reviews/:id
router.get("/:id", validateMongoIdParam, getReviewById);

// ── Create ────────────────────────────────────────────────────
// POST /api/reviews
router.post("/", protect, validateReviewCreate, createReview);

// ── Update ───────────────────────────────────────────────────
// PUT /api/reviews/:id
router.put("/:id", protect, validateMongoIdParam, validateReviewUpdate, updateReview);

// ── Helpful vote (NEW) ────────────────────────────────────────
// PATCH /api/reviews/:id/helpful
router.patch("/:id/helpful", protect, validateMongoIdParam, toggleHelpfulVote);

// ── Admin moderation ─────────────────────────────────────────
// PUT /api/reviews/:id/moderate
router.put("/:id/moderate", validateMongoIdParam, moderateReview);

// ── Admin reply (multiple alias paths for back-compat) ────────
router.patch("/:id/respond", protect, adminOnly, validateMongoIdParam, replyToReview);
router.put("/:id/reply", protect, adminOnly, validateMongoIdParam, replyToReview);
router.put("/respond/:id", protect, adminOnly, validateMongoIdParam, replyToReview);
router.put("/:id/respond", protect, adminOnly, validateMongoIdParam, replyToReview);

// ── Delete ───────────────────────────────────────────────────
// DELETE /api/reviews/:id
router.delete("/:id", protect, validateMongoIdParam, deleteReview);

module.exports = router;
