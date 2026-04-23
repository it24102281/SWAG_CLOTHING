import { axiosInstance as axios } from "../context/AuthContext";

const REVIEWS_PATH = "/reviews";
const unwrap = (response) => response?.data?.data ?? response?.data ?? null;

export const reviewsApi = {
  // Get all reviews for a product (public)
  forProduct: async (productId) =>
    unwrap(await axios.get(`${REVIEWS_PATH}/product/${productId}`)),

  // Check if current user already reviewed a product
  myReviewForProduct: async (productId) => {
    try {
      const result = await axios.get(`${REVIEWS_PATH}/product/${productId}`);
      return result?.data?.reviews || [];
    } catch {
      return [];
    }
  },

  // Check validation eligibility for reviewing a product
  checkEligibility: async (productId) => {
    try {
      const res = await axios.get(`${REVIEWS_PATH}/eligibility/${productId}`);
      return res.data || { canReview: false, message: "Unknown eligibility." };
    } catch (err) {
      return {
        canReview: false,
        message: err.response?.data?.message || "Failed to check eligibility.",
      };
    }
  },

  // Submit a new review
  create: async (payload) =>
    unwrap(await axios.post(REVIEWS_PATH, payload)),

  // Edit own review
  update: async (id, payload) =>
    unwrap(await axios.put(`${REVIEWS_PATH}/${id}`, payload)),

  // Delete own review
  remove: async (id) =>
    unwrap(await axios.delete(`${REVIEWS_PATH}/${id}`)),

  // Toggle helpful vote on a review
  toggleHelpful: async (reviewId) => {
    const res = await axios.patch(`${REVIEWS_PATH}/${reviewId}/helpful`);
    return res.data; // { success, action, helpfulVotesCount, hasVotedHelpful }
  },
};
