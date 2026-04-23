import React, { useState, useEffect, useRef } from "react";
import useReviews from "../hooks/useReviews";
import {
  FiX,
  FiSearch,
  FiRefreshCw,
  FiEye,
  FiMessageSquare,
  FiTrash2,
  FiCopy,
  FiFilter,
} from "react-icons/fi";
import "./ReviewsPage.css";
import "./Orders.css";

// Star rating component
const StarRating = ({ rating, onRate, interactive = false }) => {
  const [hover, setHover] = useState(0);
  return (
    <div className="stars">
      {[1, 2, 3, 4, 5].map((s) => (
        <span
          key={s}
          className={`star ${s <= (hover || rating) ? "filled" : ""}`}
          onClick={() => interactive && onRate && onRate(s)}
          onMouseEnter={() => interactive && setHover(s)}
          onMouseLeave={() => interactive && setHover(0)}
        >★</span>
      ))}
    </div>
  );
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString();
};

const formatTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString();
};

const ModalStars = ({ rating = 0 }) => {
  const normalized = Math.max(0, Math.min(5, Number(rating) || 0));
  return (
    <div className="modal-stars" aria-label={`Rating ${normalized} out of 5`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <span key={value} className={`modal-star ${value <= normalized ? "filled" : "empty"}`}>★</span>
      ))}
      <span className="modal-stars-value">{normalized} / 5</span>
    </div>
  );
};

const SENTIMENT_META = {
  positive: { label: "Positive", color: "#166534", bg: "#dcfce7" },
  neutral:  { label: "Neutral",  color: "#374151", bg: "#f3f4f6" },
  negative: { label: "Negative", color: "#9b1c1c", bg: "#fee2e2" },
};

const BADGE_META = {
  top_reviewer:     { label: "Top Reviewer",     color: "#7c3aed", bg: "rgba(124,58,237,0.09)" },
  fashion_expert:   { label: "Fashion Expert",   color: "#0369a1", bg: "rgba(3,105,161,0.09)" },
  frequent_shopper: { label: "Frequent Shopper", color: "#0F172A", bg: "rgba(15,23,42,0.07)" },
  verified_buyer:   { label: "Verified Buyer",   color: "#166534", bg: "rgba(22,101,52,0.09)" },
};

const SentimentPill = ({ sentiment }) => {
  const meta = SENTIMENT_META[sentiment] || SENTIMENT_META.neutral;
  return (
    <span style={{ background: meta.bg, color: meta.color, borderRadius: 999, padding: "2px 10px", fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
      {meta.label}
    </span>
  );
};

const ReviewerBadges = ({ badges = [] }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
    {badges.map((id) => {
      const meta = BADGE_META[id];
      if (!meta) return null;
      return (
        <span key={id} style={{ background: meta.bg, color: meta.color, borderRadius: 999, padding: "1px 8px", fontSize: 10, fontWeight: 700 }}>
          {meta.label}
        </span>
      );
    })}
  </div>
);

function ReviewsPage() {
  const { reviews, loading, fetchReviews, adminDeleteReview, replyToReview } = useReviews();
  const reviewsList = Array.isArray(reviews) ? reviews : [];
  const [searchTerm, setSearchTerm] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState(false);
  const [sortBy, setSortBy] = useState("recent");
  const [selectedReview, setSelectedReview] = useState(null);
  const [replyReview, setReplyReview] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState("");
  const [replySuccess, setReplySuccess] = useState("");
  const [deleteLoadingId, setDeleteLoadingId] = useState("");
  const [modalToast, setModalToast] = useState("");
  const viewModalRef = useRef(null);
  const modalToastTimerRef = useRef(null);
  const replyMessageTimerRef = useRef(null);

  const applyFilters = (params = {}) => {
    const query = {};
    if (params.sentiment || sentimentFilter) query.sentiment = params.sentiment ?? sentimentFilter;
    if (params.verifiedOnly ?? verifiedFilter) query.verifiedOnly = "true";
    if (params.sortBy || sortBy) query.sortBy = params.sortBy ?? sortBy;
    fetchReviews(query);
  };

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  useEffect(() => {
    return () => {
      if (modalToastTimerRef.current) {
        window.clearTimeout(modalToastTimerRef.current);
      }
      if (replyMessageTimerRef.current) {
        window.clearTimeout(replyMessageTimerRef.current);
      }
    };
  }, []);


  const showModalToast = (message, duration = 1600) => {
    setModalToast(message);
    if (modalToastTimerRef.current) {
      window.clearTimeout(modalToastTimerRef.current);
    }
    modalToastTimerRef.current = window.setTimeout(() => setModalToast(""), duration);
  };
  useEffect(() => {
    if (!selectedReview) return undefined;

    const node = viewModalRef.current;
    if (!node) return undefined;

    const focusableSelector = [
      "button:not([disabled])",
      "[href]",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    const focusables = Array.from(node.querySelectorAll(focusableSelector));
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (first) {
      window.setTimeout(() => first.focus(), 0);
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedReview(null);
        return;
      }

      if (event.key !== "Tab" || focusables.length === 0) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedReview]);

  const handleDelete = async (id, closeAfter = false) => {
    if (!window.confirm("Delete this review?")) return;
    try {
      setDeleteLoadingId(id);
      await adminDeleteReview(id);
      showModalToast("Review deleted successfully");
      if (closeAfter) {
        setSelectedReview(null);
      }
    } catch (error) {
      showModalToast(error?.message || "Failed to delete review");
    } finally {
      setDeleteLoadingId("");
    }
  };

  const openReplyModal = (review) => {
    setSelectedReview(null);
    setReplyReview(review);
    setReplyText(review?.adminReply || "");
    setReplyError("");
    setReplySuccess("");
  };

  const copyProductId = async (productIdValue) => {
    const productId = String(productIdValue || "").trim();
    if (!productId) return;

    try {
      await navigator.clipboard.writeText(productId);
      showModalToast("Product ID copied");
    } catch (error) {
      console.error("Failed to copy product ID", error);
      showModalToast("Failed to copy Product ID");
    }
  };

  const submitReply = async () => {
    const text = String(replyText || "").trim().replace(/\s+/g, " ");
    if (!replyReview?._id) return;
    if (replyLoading) return;

    if (!text) {
      setReplyError("Reply is required");
      return;
    }

    if (text.length < 5) {
      setReplyError("Reply must be at least 5 characters");
      return;
    }

    if (text.length > 300) {
      setReplyError("Reply cannot exceed 300 characters");
      return;
    }

    try {
      setReplyLoading(true);
      setReplyError("");
      setReplySuccess("");
      if (process.env.NODE_ENV !== "production") {
        console.log("[reviews.reply] submitting", {
          reviewId: replyReview._id,
          payloadLength: text.length,
        });
      }
      await replyToReview(replyReview._id, text);
      setReplyText(text);
      setReplySuccess("Response saved successfully");
      if (replyMessageTimerRef.current) {
        window.clearTimeout(replyMessageTimerRef.current);
      }
      replyMessageTimerRef.current = window.setTimeout(() => {
        setReplyReview(null);
        setReplyText("");
        setReplySuccess("");
        setReplyError("");
      }, 900);
    } catch (error) {
      setReplyError(error?.message || "Failed to save response");
    } finally {
      setReplyLoading(false);
    }
  };

  const filtered = reviewsList.filter((r) => {
    const matchSearch =
      r.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.productName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(r.productId || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.reviewText?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSentiment = !sentimentFilter || r.sentiment === sentimentFilter;
    const matchVerified = !verifiedFilter || r.isVerifiedBuyer === true;
    return matchSearch && matchSentiment && matchVerified;
  });

  const avgRating = reviewsList.length
    ? (reviewsList.reduce((s, r) => s + r.rating, 0) / reviewsList.length).toFixed(1)
    : "0.0";

  return (
    <div style={{ padding: "24px", background: "white" }} className="reviews-section">
      {modalToast ? (
        <div className="review-toast" role="status" aria-live="polite">{modalToast}</div>
      ) : null}

      <div className="page-header">
        <div>
          <h2 className="page-title">Feedback & Reviews</h2>
          <p className="page-subtitle">Manage customer reviews and ratings</p>
        </div>
        <button className="btn-primary" onClick={fetchReviews}><FiRefreshCw /> Refresh</button>
      </div>

      {/* Stats */}
      <div className="reviews-stats">
        {[
          { label: "Total Reviews", value: reviewsList.length, icon: "💬" },
          { label: "Avg Rating", value: `${avgRating} ★`, icon: "⭐" },
          { label: "Positive", value: reviewsList.filter((r) => r.sentiment === "positive").length, icon: "😊" },
          { label: "Negative", value: reviewsList.filter((r) => r.sentiment === "negative").length, icon: "😔" },
          { label: "Verified Buyers", value: reviewsList.filter((r) => r.isVerifiedBuyer).length, icon: "✓" },
          { label: "Most Helpful ↑", value: reviewsList.reduce((max, r) => Math.max(max, r.helpfulVotesCount || 0), 0), icon: "👍" },
        ].map((s) => (
          <div className="review-stat-box" key={s.label}>
            <div className="rs-icon">{s.icon}</div>
            <h4>{s.label}</h4>
            <div className="rs-value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Search + Filters */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "12px" }}>
        <div className="inv-search-box">
          <FiSearch />
          <input placeholder="Search by reviewer, product..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={sentimentFilter}
            onChange={(e) => setSentimentFilter(e.target.value)}
            style={{ border: "1px solid #d9e4f2", borderRadius: 10, padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "#173056", background: "#f8fbff", cursor: "pointer" }}
          >
            <option value="">All Sentiments</option>
            <option value="positive">😊 Positive</option>
            <option value="neutral">😐 Neutral</option>
            <option value="negative">😔 Negative</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{ border: "1px solid #d9e4f2", borderRadius: 10, padding: "6px 12px", fontSize: 13, fontWeight: 600, color: "#173056", background: "#f8fbff", cursor: "pointer" }}
          >
            <option value="recent">Latest First</option>
            <option value="helpful">Most Helpful</option>
            <option value="rating_desc">Highest Rated</option>
            <option value="rating_asc">Lowest Rated</option>
          </select>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: "#173056", cursor: "pointer", userSelect: "none" }}>
            <input type="checkbox" checked={verifiedFilter} onChange={(e) => setVerifiedFilter(e.target.checked)} style={{ accentColor: "#0b1f3a" }} />
            Verified Buyers Only
          </label>
        </div>
      </div>

      {/* Reviews Table */}
      <div className="reviews-table-card">
        <div className="reviews-table-header">
          <h3>Reviews ({filtered.length})</h3>
        </div>
        {loading ? <p style={{ padding: "24px", textAlign: "center" }}>Loading reviews...</p> : (
          <div style={{ overflowX: "auto" }}>
            <table className="reviews-table">
              <thead>
                <tr>
                  <th>Reviewer</th><th>Product</th><th>Rating</th>
                  <th>Sentiment</th><th>Verified</th><th>Helpful</th><th>Badges</th>
                  <th>Review</th><th>Date</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div className="reviewer-avatar">{r.userName?.charAt(0) || "U"}</div>
                        <div>
                          <div className="reviewer-name">{r.userName}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className="product-link">{r.productName || "Product"}</span></td>
                    <td><StarRating rating={r.rating} /></td>
                    <td><SentimentPill sentiment={r.sentiment} /></td>
                    <td>
                      {r.isVerifiedBuyer ? (
                        <span style={{ color: "#166534", fontWeight: 700, fontSize: 12 }}>✓ Yes</span>
                      ) : (
                        <span style={{ color: "#9ca3af", fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 700, fontSize: 13, textAlign: "center" }}>{r.helpfulVotesCount || 0}</td>
                    <td><ReviewerBadges badges={r.reviewerBadges || []} /></td>
                    <td><div className="review-text-cell">{r.reviewText}</div></td>
                    <td>
                      <div className="reviewer-date">{new Date(r.createdAt).toLocaleDateString()}</div>
                    </td>
                    <td>
                      <div className="review-action-row">
                        <button className="btn-review-action" onClick={() => setSelectedReview(r)}>
                          <FiEye /> View
                        </button>
                        <button className="btn-review-action" onClick={() => openReplyModal(r)}>
                          <FiMessageSquare /> Response
                        </button>
                        <button className="btn-review-action danger" onClick={() => handleDelete(r._id)} disabled={deleteLoadingId === r._id}>
                          <FiTrash2 /> {deleteLoadingId === r._id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan="10" style={{ textAlign: "center", padding: "20px", color: "#a0aec0" }}>No reviews found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReview ? (
        <div className="review-modal-overlay" onClick={() => setSelectedReview(null)}>
          <div
            className="review-modal review-modal-premium"
            onClick={(event) => event.stopPropagation()}
            ref={viewModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-details-title"
          >
            <div className="review-modal-head">
              <div className="review-modal-title-wrap">
                <p className="review-modal-eyebrow">Review Center</p>
                <h3 id="review-details-title">Customer Review Details</h3>
                <p className="review-modal-subtitle">Review information and admin response details</p>
              </div>
              <button className="review-modal-close" onClick={() => setSelectedReview(null)} aria-label="Close review details">
                <FiX />
              </button>
            </div>

            <div className="review-modal-content premium">
              <div className="review-details-grid">
                <div className="review-detail-item">
                  <span className="label">Customer Name</span>
                  <span className="value">{selectedReview.userName || "Anonymous"}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Product Name</span>
                  <span className="value">{selectedReview.productName || "Product"}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Product ID</span>
                  <div className="product-id-row">
                    <span className="product-id-value">{String(selectedReview.productId || "N/A")}</span>
                    <button
                      className="copy-product-id-btn"
                      onClick={() => copyProductId(selectedReview.productId)}
                      title="Copy Product ID"
                      aria-label="Copy Product ID"
                    >
                      <FiCopy className="copy-product-id-icon" />
                    </button>
                  </div>
                </div>
                <div className="review-detail-item">
                  <span className="label">Rating</span>
                  <ModalStars rating={selectedReview.rating || 0} />
                </div>
                <div className="review-detail-item">
                  <span className="label">Sentiment</span>
                  <SentimentPill sentiment={selectedReview.sentiment} />
                </div>
                <div className="review-detail-item">
                  <span className="label">Verified Buyer</span>
                  <span className="value" style={{ color: selectedReview.isVerifiedBuyer ? "#166534" : "#9ca3af" }}>
                    {selectedReview.isVerifiedBuyer ? "✓ Yes" : "No"}
                  </span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Helpful Votes</span>
                  <span className="value">{selectedReview.helpfulVotesCount || 0}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Reviewer Badges</span>
                  <ReviewerBadges badges={selectedReview.reviewerBadges || []} />
                </div>
                <div className="review-detail-item">
                  <span className="label">Review Date</span>
                  <span className="value">{formatDate(selectedReview.createdAt)}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Review Time</span>
                  <span className="value">{formatTime(selectedReview.createdAt)}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Response Date</span>
                  <span className="value">{formatDate(selectedReview.adminReplyAt)}</span>
                </div>
                <div className="review-detail-item">
                  <span className="label">Review Status</span>
                  <span className={`reply-status-badge ${selectedReview.adminReply ? "replied" : "pending"}`}>
                    {selectedReview.adminReply ? "Replied" : "Pending Reply"}
                  </span>
                </div>
              </div>

              <div className="review-message-sections">
                <div className="review-modal-block customer">
                  <strong>Review Message</strong>
                  <p>{selectedReview.reviewText || "No review text"}</p>
                </div>
                <div className="review-modal-block admin">
                  <div className="response-title-row">
                    <strong>Admin Response</strong>
                    <span className={`reply-status-badge ${selectedReview.adminReply ? "replied" : "pending"}`}>
                      {selectedReview.adminReply ? "Replied" : "Pending Reply"}
                    </span>
                  </div>
                  <p>{selectedReview.adminReply || "No response yet"}</p>
                </div>
              </div>

              <div className="review-modal-actions">
                <button className="btn-review-action" onClick={() => setSelectedReview(null)}>Close</button>
                <button className="btn-review-action primary" onClick={() => openReplyModal(selectedReview)}>
                  <FiMessageSquare /> Response
                </button>
                <button className="btn-review-action danger" onClick={() => handleDelete(selectedReview._id, true)} disabled={deleteLoadingId === selectedReview._id}>
                  <FiTrash2 /> {deleteLoadingId === selectedReview._id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {replyReview ? (
        <div className="review-modal-overlay" onClick={() => setReplyReview(null)}>
          <div className="review-modal" onClick={(event) => event.stopPropagation()}>
            <div className="review-modal-header">
              <h3>Respond to Customer Review</h3>
              <button className="review-modal-close" onClick={() => setReplyReview(null)}>
                <FiX />
              </button>
            </div>
            <div className="review-modal-content">
              <p><strong>Customer:</strong> {replyReview.userName || "Anonymous"}</p>
              <p><strong>Product:</strong> {replyReview.productName || "Product"}</p>
              <p><strong>Product ID:</strong> {replyReview.productId || "N/A"}</p>
              {replyError ? <div className="review-inline-message error" role="alert">{replyError}</div> : null}
              {replySuccess ? <div className="review-inline-message success" role="status" aria-live="polite">{replySuccess}</div> : null}
              <textarea
                className="review-reply-input"
                rows={5}
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
                placeholder="Write a professional response for customer review..."
                maxLength={300}
              />
              <div className="review-modal-actions">
                <button className="btn-review-action" onClick={() => setReplyReview(null)}>Cancel</button>
                <button className="btn-review-action primary" onClick={submitReply} disabled={replyLoading}>
                  {replyLoading ? "Saving..." : "Save Response"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ReviewsPage;
