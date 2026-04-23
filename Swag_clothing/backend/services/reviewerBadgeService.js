// services/reviewerBadgeService.js
// Computes reviewer badges dynamically based on review history and order data.
// Designed to be easy to extend – just add a new rule to BADGE_RULES.

const Order = require('../models/Order');
const Review = require('../models/Review');

/**
 * Badge definitions.
 * Each entry: { id, label, check(stats) → boolean }
 * "stats" is the computed object built below.
 */
const BADGE_RULES = [
  {
    id: 'verified_buyer',
    label: 'Verified Buyer',
    // Applied per-review, not globally – handled at review creation time.
    // This entry exists so front-end badge rendering is centralised.
    check: () => false, // never auto-applied globally
  },
  {
    id: 'frequent_shopper',
    label: 'Frequent Shopper',
    // User has 3 or more delivered orders
    check: (stats) => stats.deliveredOrderCount >= 3,
  },
  {
    id: 'top_reviewer',
    label: 'Top Reviewer',
    // User has written 5+ reviews AND received 10+ helpful votes in total
    check: (stats) => stats.totalReviews >= 5 && stats.totalHelpfulVotesReceived >= 10,
  },
  {
    id: 'fashion_expert',
    label: 'Fashion Expert',
    // User has 3+ reviews with an average helpful count >= 3
    check: (stats) =>
      stats.totalReviews >= 3 && stats.averageHelpfulVotesPerReview >= 3,
  },
];

/**
 * Compute global reviewer badges for a given userId.
 * Returns an array of badge ids that the user qualifies for.
 *
 * @param {string|ObjectId} userId
 * @returns {Promise<string[]>} – array of badge ids e.g. ['frequent_shopper', 'top_reviewer']
 */
const computeReviewerBadges = async (userId) => {
  try {
    const [deliveredOrderCount, userReviews] = await Promise.all([
      Order.countDocuments({ userId, orderStatus: 'Delivered' }),
      Review.find({ userId }).select('helpfulVotesCount').lean(),
    ]);

    const totalReviews = userReviews.length;
    const totalHelpfulVotesReceived = userReviews.reduce(
      (sum, r) => sum + (Number(r.helpfulVotesCount) || 0),
      0
    );
    const averageHelpfulVotesPerReview =
      totalReviews > 0 ? totalHelpfulVotesReceived / totalReviews : 0;

    const stats = {
      deliveredOrderCount,
      totalReviews,
      totalHelpfulVotesReceived,
      averageHelpfulVotesPerReview,
    };

    return BADGE_RULES.filter((rule) => rule.id !== 'verified_buyer' && rule.check(stats)).map(
      (rule) => rule.id
    );
  } catch {
    return [];
  }
};

/**
 * Human-readable label for a badge id.
 */
const getBadgeLabel = (id) => {
  const rule = BADGE_RULES.find((r) => r.id === id);
  return rule ? rule.label : id;
};

module.exports = { computeReviewerBadges, getBadgeLabel, BADGE_RULES };
