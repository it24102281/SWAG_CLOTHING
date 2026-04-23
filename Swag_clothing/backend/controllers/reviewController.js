// controllers/reviewController.js
// MVC Layer: Controller – Handles Feedback & Review Management

const Review = require("../models/Review");
const Cloth = require("../models/Cloth");
const Order = require("../models/Order");
const { normalizeReviewText, validateReviewPayload } = require("../utils/reviewValidation");
const { analyseSentiment } = require("../utils/sentimentAnalysis");
const { computeReviewerBadges } = require("../services/reviewerBadgeService");

// ─────────────────────────────────────────────────────────────
// INTERNAL HELPERS
// ─────────────────────────────────────────────────────────────

/** Check if a user purchased a product and whether it was delivered */
const checkPurchaseStatus = async (userId, product) => {
  if (!product) return { hasPurchased: false, isDelivered: false };
  const productId = String(product._id);
  const productName = product.name;

  const orders = await Order.find({ userId }).select("items orderStatus").lean();
  let hasPurchased = false;
  let isDelivered = false;

  const extractId = (val) => {
    if (!val) return null;
    return val._id ? String(val._id) : String(val);
  };

  for (const order of orders) {
    for (const item of (order.items || [])) {
      const itemPid = extractId(item.productId);
      const itemCid = extractId(item.clothId);
      const isIdMatch = itemPid === productId || itemCid === productId;
      const isLegacyNameMatch = !itemPid && !itemCid && item.productName === productName;

      if (isIdMatch || isLegacyNameMatch) {
        hasPurchased = true;
        if (order.orderStatus === "Delivered") isDelivered = true;
      }
    }
  }
  return { hasPurchased, isDelivered };
};

/** Recalculate and save product average rating + review count */
const refreshProductReviewSummary = async (productId) => {
  if (!productId) return;
  const approvedReviews = await Review.find({ productId, isApproved: true }).select("rating");
  const reviewCount = approvedReviews.length;
  const ratingAverage =
    reviewCount > 0
      ? approvedReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount
      : 0;
  await Cloth.findByIdAndUpdate(productId, {
    reviewCount,
    ratingAverage: Number(ratingAverage.toFixed(1)),
  });
};

/**
 * Recalculate global reviewer badges for a user and persist them
 * on ALL reviews the user has written.
 */
const refreshReviewerBadges = async (userId) => {
  try {
    const badges = await computeReviewerBadges(userId);
    await Review.updateMany({ userId }, { $set: { reviewerBadges: badges } });
  } catch {
    // Non-fatal: badge refresh failure should not break the main operation
  }
};

/** Normalise a review document for the admin-facing response */
const normalizeReviewForAdmin = (review) => {
  if (!review) return review;
  const populatedProduct =
    review.productId && typeof review.productId === "object" ? review.productId : null;
  const productReferenceId = populatedProduct?._id || review.productRefId || review.productId;
  const productDisplayId =
    populatedProduct?.productId || review.productCode || review.productId || null;

  return {
    ...review,
    productRefId: productReferenceId ? String(productReferenceId) : null,
    productId: productDisplayId ? String(productDisplayId) : null,
    productName: review.productName || populatedProduct?.name || "",
    adminResponse: review.adminReply || "",
    responseDate: review.adminReplyAt || null,
    repliedBy: review.adminRepliedBy || "",
    replyStatus: review.adminReply ? "Replied" : "Pending Reply",
  };
};

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

const createReview = async (req, res) => {
  try {
    const { productId, productName, orderId, rating, reviewText } = req.body;

    if (!productId && !productName) {
      return res.status(400).json({ error: "productId or productName is required." });
    }

    const normalizedReviewText = normalizeReviewText(reviewText).trimmedText;
    const validation = validateReviewPayload({ rating, reviewText: normalizedReviewText });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.message });
    }

    const mongoose = require("mongoose");
    let targetProductId = productId;
    let product = null;

    if (targetProductId && mongoose.isValidObjectId(targetProductId)) {
      product = await Cloth.findById(targetProductId).select("_id productId name").lean();
    } else if (productName) {
      product = await Cloth.findOne({ name: productName }).select("_id productId name").lean();
      if (product) targetProductId = product._id;
    }

    if (!product || !targetProductId) {
      return res.status(404).json({ error: "Product not found. Please check the product reference." });
    }

    const existing = await Review.findOne({ userId: req.user._id, productId: targetProductId });
    if (existing) {
      return res.status(400).json({ error: "You have already reviewed this product." });
    }

    const { hasPurchased, isDelivered } = await checkPurchaseStatus(req.user._id, product);
    if (!hasPurchased) {
      return res.status(400).json({ error: "Only customers who purchased this product can write a review." });
    }
    if (!isDelivered) {
      return res.status(400).json({ error: "You can review this product only after delivery." });
    }

    // Compute sentiment automatically
    const sentiment = analyseSentiment(normalizedReviewText, rating);

    const review = new Review({
      userId: req.user._id,
      userName: req.user.name,
      productId: targetProductId,
      orderId: orderId || null,
      productCode: product?.productId || "",
      productName: product?.name || productName,
      rating,
      reviewText: normalizedReviewText,
      sentiment,
      isVerifiedBuyer: isDelivered, // always true here since we checked above
    });

    await review.save();
    await refreshProductReviewSummary(String(targetProductId));
    // Refresh global badges for this reviewer
    await refreshReviewerBadges(req.user._id);

    // Return the saved review with updated badges
    const saved = await Review.findById(review._id).lean();
    return res.status(201).json({ success: true, message: "Review submitted successfully!", review: saved });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: "You have already reviewed this product." });
    }
    return res.status(500).json({ error: err.message || "Failed to submit review." });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

/** GET /api/reviews – All reviews (admin dashboard view) */
const getAllReviews = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Admin filter support: ?sentiment=positive|neutral|negative
    // &verifiedOnly=true &sortBy=helpful
    const filter = {};
    if (req.query.sentiment && ["positive", "neutral", "negative"].includes(req.query.sentiment)) {
      filter.sentiment = req.query.sentiment;
    }
    if (req.query.verifiedOnly === "true") {
      filter.isVerifiedBuyer = true;
    }

    const sortMap = {
      helpful: { helpfulVotesCount: -1 },
      recent: { createdAt: -1 },
      rating_desc: { rating: -1 },
      rating_asc: { rating: 1 },
    };
    const sort = sortMap[req.query.sortBy] || { createdAt: -1 };

    const [reviews, total] = await Promise.all([
      Review.find(filter)
        .populate("productId", "_id productId name")
        .sort(sort)
        .limit(limit)
        .skip(skip)
        .lean()
        .select(
          "userName productName productId rating reviewText isApproved isFlagged sentiment isVerifiedBuyer helpfulVotesCount reviewerBadges createdAt adminReply adminReplyAt adminRepliedBy"
        ),
      Review.countDocuments(filter),
    ]);

    const normalizedReviews = reviews.map(normalizeReviewForAdmin);
    res.json({
      data: normalizedReviews,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
};

/**
 * GET /api/reviews/eligibility/:productId
 * Check review eligibility for a product (Customer)
 */
const getEligibility = async (req, res) => {
  try {
    const mongoose = require("mongoose");
    let searchId = req.params.productId;

    if (!mongoose.isValidObjectId(searchId)) {
      const product = await Cloth.findOne({ name: searchId }).select("_id name").lean();
      if (!product)
        return res.json({
          canReview: false,
          hasPurchased: false,
          delivered: false,
          alreadyReviewed: false,
          message: "Product not found.",
        });
      searchId = String(product._id);
    }

    const product = await Cloth.findById(searchId).select("_id name").lean();
    if (!product)
      return res.json({
        canReview: false,
        hasPurchased: false,
        delivered: false,
        alreadyReviewed: false,
        message: "Product not found.",
      });

    const existing = await Review.findOne({ userId: req.user._id, productId: searchId });
    if (existing) {
      return res.json({
        canReview: false,
        hasPurchased: true,
        delivered: true,
        alreadyReviewed: true,
        existingReviewId: existing._id,
        message: "You have already reviewed this product.",
      });
    }

    const { hasPurchased, isDelivered } = await checkPurchaseStatus(req.user._id, product);
    if (!hasPurchased) {
      return res.json({
        canReview: false,
        hasPurchased: false,
        delivered: false,
        alreadyReviewed: false,
        message: "Only verified buyers can review this product.",
      });
    }
    if (!isDelivered) {
      return res.json({
        canReview: false,
        hasPurchased: true,
        delivered: false,
        alreadyReviewed: false,
        message: "Review will be available after delivery.",
      });
    }

    return res.json({ canReview: true, hasPurchased: true, delivered: true, alreadyReviewed: false, message: "" });
  } catch {
    res.status(500).json({ error: "Failed to check eligibility." });
  }
};

/**
 * GET /api/reviews/product/:productId
 * Public – returns approved reviews for a product.
 * Also returns whether the current authenticated user voted on each review
 * if a token is present (optional auth via x-user-id header or decoded token).
 */
const getProductReviews = async (req, res) => {
  try {
    const mongoose = require("mongoose");
    let searchId = req.params.productId;

    if (!mongoose.isValidObjectId(searchId)) {
      const product = await Cloth.findOne({ name: searchId }).select("_id").lean();
      if (!product) return res.json({ reviews: [], averageRating: "0.0", total: 0 });
      searchId = String(product._id);
    }

    // The requesting user id – populated by protect middleware on authenticated requests
    // or extracted from the optional auth header.
    const requestingUserId = req.user ? String(req.user._id) : null;

    const rawReviews = await Review.find({ productId: searchId, isApproved: true })
      .sort({ helpfulVotesCount: -1, createdAt: -1 }) // Most helpful first, then newest
      .lean()
      .select(
        "userId userName rating reviewText sentiment isVerifiedBuyer helpfulVotesCount helpfulVotedBy reviewerBadges createdAt adminReply adminReplyAt adminRepliedBy"
      );

    const reviews = rawReviews.map((review) => {
      const hasVoted = requestingUserId
        ? review.helpfulVotedBy.some((id) => String(id) === requestingUserId)
        : false;

      return {
        ...review,
        // Remove full voter list from public payload – only send count and personal vote status
        helpfulVotedBy: undefined,
        hasVotedHelpful: hasVoted,
        adminResponse: review.adminReply || "",
        responseDate: review.adminReplyAt || null,
        repliedBy: review.adminRepliedBy || "",
        isReplied: Boolean(review.adminReply),
        replyStatus: review.adminReply ? "Replied" : "Pending Reply",
      };
    });

    const avgRating =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

    res.json({ reviews, averageRating: avgRating.toFixed(1), total: reviews.length });
  } catch {
    res.status(500).json({ error: "Failed to fetch product reviews" });
  }
};

/** GET /api/reviews/:id – Single review (admin/detail views) */
const getReviewById = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
      .populate("productId", "_id productId name")
      .lean();
    if (!review) return res.status(404).json({ error: "Review not found" });
    return res.json({ data: normalizeReviewForAdmin(review) });
  } catch {
    return res.status(500).json({ error: "Failed to fetch review" });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

/** PUT /api/reviews/:id – Edit own review (customer) */
const updateReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ error: "Review not found" });

    if (review.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "You can only edit your own reviews" });
    }

    if (req.body.rating !== undefined) {
      review.rating = req.body.rating;
    }

    if (req.body.reviewText !== undefined) {
      const normalizedReviewText = normalizeReviewText(req.body.reviewText).trimmedText;
      const validation = validateReviewPayload({
        rating: req.body.rating !== undefined ? req.body.rating : review.rating,
        reviewText: normalizedReviewText,
      });
      if (!validation.valid) {
        return res.status(400).json({ error: validation.message });
      }
      review.reviewText = normalizedReviewText;
    }

    // Re-compute sentiment whenever text or rating changes
    review.sentiment = analyseSentiment(review.reviewText, review.rating);

    await review.save();
    await refreshProductReviewSummary(review.productId);
    await refreshReviewerBadges(review.userId);

    res.json(review);
  } catch {
    res.status(400).json({ error: "Failed to update review" });
  }
};

/** PUT /api/reviews/:id/moderate – Admin approve/reject */
const moderateReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isApproved: req.body.isApproved, isFlagged: req.body.isFlagged },
      { new: true }
    );
    if (!review) return res.status(404).json({ error: "Review not found" });
    await refreshProductReviewSummary(review.productId);
    res.json({ message: "Review moderated", review });
  } catch {
    res.status(500).json({ error: "Failed to moderate review" });
  }
};

/** PATCH /api/reviews/:id/respond – Admin reply */
const replyToReview = async (req, res) => {
  try {
    const rawReply = String(req.body?.adminReply ?? req.body?.adminResponse ?? "");
    const adminReply = rawReply.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

    if (!adminReply) return res.status(400).json({ error: "Reply is required" });
    if (adminReply.length < 5) return res.status(400).json({ error: "Reply must be at least 5 characters" });
    if (adminReply.length > 300) return res.status(400).json({ error: "Reply cannot exceed 300 characters" });

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      {
        adminReply,
        adminReplyAt: new Date(),
        adminRepliedBy: req.user?.email || "admin@swag.com",
      },
      { new: true }
    );

    if (!review) return res.status(404).json({ error: "Review not found" });

    return res.json({
      message: "Response saved successfully",
      review: normalizeReviewForAdmin(review.toObject()),
      data: normalizeReviewForAdmin(review.toObject()),
    });
  } catch {
    return res.status(500).json({ error: "Failed to save response" });
  }
};

// ─────────────────────────────────────────────────────────────
// HELPFUL VOTE  (NEW)
// ─────────────────────────────────────────────────────────────

/**
 * PATCH /api/reviews/:id/helpful
 * Toggle "Was this review helpful?" vote.
 * Rules:
 *   - Must be logged in
 *   - Cannot vote on own review
 *   - Toggle: voting again removes the vote
 */
const toggleHelpfulVote = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id).select(
      "userId helpfulVotedBy helpfulVotesCount"
    );
    if (!review) return res.status(404).json({ error: "Review not found" });

    // Owner cannot vote on their own review
    if (review.userId.toString() === req.user._id.toString()) {
      return res.status(403).json({ error: "You cannot vote on your own review." });
    }

    const voterId = req.user._id;
    const alreadyVoted = review.helpfulVotedBy.some((id) => id.toString() === voterId.toString());

    let updatedReview;
    if (alreadyVoted) {
      // Remove vote
      updatedReview = await Review.findByIdAndUpdate(
        req.params.id,
        {
          $pull: { helpfulVotedBy: voterId },
          $inc: { helpfulVotesCount: -1 },
        },
        { new: true }
      ).select("helpfulVotesCount");
    } else {
      // Add vote
      updatedReview = await Review.findByIdAndUpdate(
        req.params.id,
        {
          $addToSet: { helpfulVotedBy: voterId },
          $inc: { helpfulVotesCount: 1 },
        },
        { new: true }
      ).select("helpfulVotesCount");
    }

    // Recalculate badges for the review *owner* (helpful votes affect Top Reviewer badge)
    await refreshReviewerBadges(review.userId);

    return res.json({
      success: true,
      action: alreadyVoted ? "removed" : "added",
      helpfulVotesCount: updatedReview.helpfulVotesCount,
      hasVotedHelpful: !alreadyVoted,
    });
  } catch {
    return res.status(500).json({ error: "Failed to update helpful vote." });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

/** DELETE /api/reviews/:id */
const deleteReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ error: "Review not found" });

    const isAdmin = req.user?.email === "admin@swag.com" || req.user?.role === "admin";
    if (!isAdmin && review.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "You can only delete your own reviews" });
    }

    const ownerId = review.userId;
    await Review.findByIdAndDelete(req.params.id);
    await refreshProductReviewSummary(review.productId);
    await refreshReviewerBadges(ownerId);

    res.json({
      message: "Review deleted successfully",
      deletedReviewId: review._id,
      productId: review.productId,
    });
  } catch {
    res.status(500).json({ error: "Failed to delete review" });
  }
};

module.exports = {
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
};
