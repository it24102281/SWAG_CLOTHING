// hooks/useReviews.js
// MVC Layer: Model (React) – Encapsulates all Review state and API calls

import { useState, useCallback } from "react";
import { axiosInstance as axios } from "../context/AuthContext";

const API = "/reviews";

const useReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [productReviews, setProductReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [loading, setLoading] = useState(false);

  /** Get all reviews (admin) */
  const fetchReviews = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const res = await axios.get(API, { params });
      const normalizedReviews = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
      setReviews(normalizedReviews);
    } catch (err) {
      console.error("Failed to fetch reviews", err);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Get reviews for a specific product (public) */
  const fetchProductReviews = useCallback(async (productId) => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/product/${productId}`);
      setProductReviews(res.data.reviews || []);
      setAverageRating(res.data.averageRating || 0);
      return res.data;
    } catch (err) {
      console.error("Failed to fetch product reviews for product", productId, err);
      setProductReviews([]);
      setAverageRating(0);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /** Submit a review (requires JWT token in headers) */
  const submitReview = useCallback(async (data, token) => {
    try {
      const res = await axios.post(API, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.data;
    } catch (err) {
      console.error("Failed to submit review:", err);
      throw err;
    }
  }, []);

  /** Edit own review */
  const updateReview = useCallback(async (id, data, token) => {
    try {
      const res = await axios.put(`${API}/${id}`, data, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchReviews();
      return res.data;
    } catch (err) {
      console.error("Failed to update review:", err);
      throw err;
    }
  }, [fetchReviews]);

  /** Delete own review (or admin deletes any) */
  const deleteReview = useCallback(async (id, token) => {
    try {
      await axios.delete(`${API}/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchReviews();
    } catch (err) {
      const message =
        err?.response?.data?.error || err?.response?.data?.message || err.message || "Failed to delete review";
      throw new Error(message);
    }
  }, [fetchReviews]);

  /** Admin: delete review */
  const adminDeleteReview = useCallback(async (id) => {
    try {
      await axios.delete(`${API}/${id}`);
      await fetchReviews();
    } catch (err) {
      const message =
        err?.response?.data?.error || err?.response?.data?.message || err.message || "Failed to delete review";
      throw new Error(message);
    }
  }, [fetchReviews]);

  /** Admin: reply to review */
  const replyToReview = useCallback(async (id, adminReply) => {
    try {
      const replyText = String(adminReply || "").trim();
      const res = await axios.patch(`${API}/${id}/respond`, {
        adminReply: replyText,
        adminResponse: replyText,
      });
      await fetchReviews();
      return res.data;
    } catch (err) {
      const message =
        err?.response?.data?.error || err?.response?.data?.message || err.message || "Failed to save response";
      throw new Error(message);
    }
  }, [fetchReviews]);

  /** Admin: approve or reject review */
  const moderateReview = useCallback(async (id, isApproved) => {
    try {
      const res = await axios.put(`${API}/${id}/moderate`, { isApproved });
      await fetchReviews();
      return res.data;
    } catch (err) {
      console.error("Failed to moderate review:", err);
      throw err;
    }
  }, [fetchReviews]);

  /**
   * Toggle helpful vote on a review.
   * Updates productReviews state optimistically then confirms from server.
   */
  const toggleHelpfulVote = useCallback(async (reviewId, currentUserId) => {
    // Optimistic update
    setProductReviews((prev) =>
      prev.map((r) => {
        if (String(r._id) !== String(reviewId)) return r;
        const wasVoted = r.hasVotedHelpful;
        return {
          ...r,
          hasVotedHelpful: !wasVoted,
          helpfulVotesCount: wasVoted
            ? Math.max(0, (r.helpfulVotesCount || 0) - 1)
            : (r.helpfulVotesCount || 0) + 1,
        };
      })
    );

    try {
      const res = await axios.patch(`${API}/${reviewId}/helpful`);
      // Sync with server truth
      const { helpfulVotesCount, hasVotedHelpful } = res.data;
      setProductReviews((prev) =>
        prev.map((r) =>
          String(r._id) === String(reviewId)
            ? { ...r, helpfulVotesCount, hasVotedHelpful }
            : r
        )
      );
      return res.data;
    } catch (err) {
      // Roll back optimistic update on failure
      setProductReviews((prev) =>
        prev.map((r) => {
          if (String(r._id) !== String(reviewId)) return r;
          const wasVoted = !r.hasVotedHelpful; // undo the flip
          return {
            ...r,
            hasVotedHelpful: wasVoted,
            helpfulVotesCount: wasVoted
              ? (r.helpfulVotesCount || 0) + 1
              : Math.max(0, (r.helpfulVotesCount || 0) - 1),
          };
        })
      );
      const message =
        err?.response?.data?.error || err?.response?.data?.message || err.message || "Failed to update vote";
      throw new Error(message);
    }
  }, []);

  return {
    reviews,
    productReviews,
    averageRating,
    loading,
    fetchReviews,
    fetchProductReviews,
    submitReview,
    updateReview,
    deleteReview,
    adminDeleteReview,
    replyToReview,
    moderateReview,
    toggleHelpfulVote,
  };
};

export default useReviews;
