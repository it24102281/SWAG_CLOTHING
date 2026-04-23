import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiChevronRight,
  FiClock,
  FiCopy,
  FiDownload,
  FiEye,
  FiMapPin,
  FiMessageSquare,
  FiPackage,
  FiPhone,
  FiRefreshCw,
  FiStar,
  FiTrash2,
  FiTruck,
  FiUser,
  FiX,
  FiZap,
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ordersApi } from "../services/ordersApi";
import { reviewsApi } from "../services/reviewsApi";
import { validateReviewForm } from "../utils/reviewValidation";
import "./MyOrdersPage.css";

/* ─────────────────────────────────────────────
   UTILS
───────────────────────────────────────────── */
const fmt = (v) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
  }).format(Number(v) || 0);

const fmtDate = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return isNaN(d) ? "—" : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  return isNaN(d) ? "—" : d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

const STATUS_CONFIG = {
  Pending:          { color: "status--pending",    dot: "#f59e0b", label: "Pending" },
  Confirmed:        { color: "status--confirmed",  dot: "#3b82f6", label: "Confirmed" },
  Processing:       { color: "status--processing", dot: "#6366f1", label: "Processing" },
  Shipped:          { color: "status--shipped",    dot: "#8b5cf6", label: "Shipped" },
  "Out for Delivery": { color: "status--ofd",     dot: "#06b6d4", label: "Out for Delivery" },
  Delivered:        { color: "status--delivered",  dot: "#10b981", label: "Delivered" },
  Cancelled:        { color: "status--cancelled",  dot: "#ef4444", label: "Cancelled" },
};

const TRACKING_STEPS = ["Placed", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];

const STEP_ICONS = {
  Placed:             "📦",
  Confirmed:          "✅",
  Processing:         "⚙️",
  Shipped:            "🚀",
  "Out for Delivery": "🚚",
  Delivered:          "🎉",
};

function getPaymentDisplay(order) {
  if (!order) return "Pending";
  // Backend already sets paymentStatus = "Paid" on delivery, but guard against stale data too
  if (order.paymentStatus === "Paid") return "Paid";
  if (String(order.paymentMethod || "").toUpperCase() === "COD") {
    if (order.orderStatus === "Delivered") return "Paid";
    return "COD / Pending";
  }
  return order.paymentStatus || "Pending";
}

function getTrackingTimeline(trackingHistory = [], fallbackStatus = "Placed") {
  const histMap = new Map();
  (Array.isArray(trackingHistory) ? trackingHistory : []).forEach((e) => {
    if (e?.status) histMap.set(e.status, e);
  });

  // Index of the furthest step reached (from trackingStatus or DB entries)
  const currentIdx = Math.max(
    TRACKING_STEPS.indexOf(fallbackStatus),
    ...Array.from(histMap.keys()).map((s) => TRACKING_STEPS.indexOf(s))
  );

  return TRACKING_STEPS.map((status, idx) => {
    const entry = histMap.get(status);
    // A step is completed if it has an explicit entry OR its index ≤ current reached index
    const completed = entry ? true : idx <= currentIdx;
    return { status, completed, timestamp: entry?.updatedAt || null };
  });
}

function getRemainingTime(order) {
  if (!order?.createdAt) return null;
  const elapsed = (Date.now() - new Date(order.createdAt)) / 3600000;
  const remaining = 3 - elapsed;
  if (remaining <= 0) return "0m";
  if (remaining < 1) return `${Math.ceil(remaining * 60)}m`;
  return `${Math.floor(remaining)}h ${Math.round((remaining % 1) * 60)}m`;
}

function canCancel(order) {
  if (!order) return false;
  if (!["Pending", "Confirmed", "Processing"].includes(order.orderStatus)) return false;
  const elapsed = (Date.now() - new Date(order.createdAt)) / 3600000;
  return elapsed <= 3;
}

function extractProductId(raw) {
  if (!raw) return null;
  if (typeof raw === "object") return String(raw._id || raw.$oid || raw) || null;
  return String(raw).trim() || null;
}

/* ─────────────────────────────────────────────
   SUB-COMPONENTS
───────────────────────────────────────────── */

/** Pill status badge */
function StatusBadge({ status, size = "md" }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Pending;
  return (
    <span className={`status-badge ${cfg.color} ${size === "sm" ? "status-badge--sm" : ""}`}>
      <span className="status-badge__dot" style={{ background: cfg.dot }} />
      {cfg.label}
    </span>
  );
}

/** Skeleton loader card */
function SkeletonCard() {
  return (
    <div className="order-card order-card--skeleton">
      <div className="sk-line sk-line--title" />
      <div className="sk-line sk-line--sub" />
      <div className="sk-line sk-line--sub" />
      <div className="sk-row">
        <div className="sk-avatar" />
        <div className="sk-avatar" />
        <div className="sk-avatar" />
      </div>
    </div>
  );
}

/** Metric card */
function MetricCard({ label, value, accent, icon }) {
  return (
    <div className={`metric-card ${accent ? "metric-card--accent" : ""}`}>
      {icon && <span className="metric-card__icon">{icon}</span>}
      <p className="metric-card__label">{label}</p>
      <p className="metric-card__value">{value}</p>
    </div>
  );
}

/** Star rating input */
function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const active = hover || value;
  return (
    <div className="star-input">
      <div className="star-buttons">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            className={`star-btn ${n <= active ? "star-btn--on" : ""}`}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            aria-label={`Rate ${n} stars`}
          >
            &#9733;
          </button>
        ))}
      </div>
      {value > 0 && (
        <span className="star-label">
          {["", "Poor", "Fair", "Good", "Very Good", "Excellent"][value]}
        </span>
      )}
    </div>
  );
}

/** Tracking timeline */
function TrackingTimeline({ order }) {
  const timeline = getTrackingTimeline(
    order?.trackingHistory,
    order?.trackingStatus || "Placed"
  );
  const isCancelled = order?.orderStatus === "Cancelled";

  if (isCancelled) {
    return (
      <div className="tracking-cancelled">
        <span className="tracking-cancelled__icon">✕</span>
        <div>
          <p className="tracking-cancelled__title">Order Cancelled</p>
          {order.cancelledAt && (
            <p className="tracking-cancelled__date">{fmtDateTime(order.cancelledAt)}</p>
          )}
          {order.cancellationReason && (
            <p className="tracking-cancelled__reason">Reason: {order.cancellationReason}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="tracking-timeline tracking-timeline--horizontal">
      {timeline.map((step, i) => {
        const isActive = step.completed && !timeline[i + 1]?.completed;
        const isLast = i === timeline.length - 1;
        return (
          <div key={step.status} className={`track-step ${step.completed ? "track-step--done" : ""} ${isActive ? "track-step--active" : ""}`}>
            <div className="track-step__top">
              <div className="track-step__dot">
                {step.completed && <span className="track-step__check">✓</span>}
              </div>
              {!isLast && <div className="track-step__line" />}
            </div>
            <div className="track-step__content">
              <div className="track-step__header">
                <span className="track-step__icon">{STEP_ICONS[step.status]}</span>
                <span className="track-step__label">{step.status}</span>
              </div>
              {isActive && <div className="track-step__pill-container"><span className="track-step__pill">Current</span></div>}
              {step.timestamp && (
                <p className="track-step__time">{fmtDateTime(step.timestamp)}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────
   REVIEW MODAL
───────────────────────────────────────────── */
function ReviewModal({ order, userId, onClose, onSuccess, showToast }) {
  const eligibleItems = (order?.items || []).filter(
    (item) => extractProductId(item.productId || item.clothId || item._id || item.productName) !== null
  );

  // Auto-select the first item to prevent submit blocking if they don't explicitly click
  const [selectedItem, setSelectedItem] = useState(
    eligibleItems.length > 0 ? eligibleItems[0] : null
  );
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [existingReview, setExistingReview] = useState(null);
  const [loadingExisting, setLoadingExisting] = useState(false);

  // Load existing review when item is selected
  useEffect(() => {
    if (!selectedItem) return;
    const pid = extractProductId(selectedItem.productId || selectedItem.clothId || selectedItem._id || selectedItem.productName);
    if (!pid) return;

    setLoadingExisting(true);
    reviewsApi
      .forProduct(pid)
      .then((data) => {
        const reviews = data?.reviews || data || [];
        const mine = Array.isArray(reviews)
          ? reviews.find((r) => String(r.userId) === String(userId))
          : null;
        if (mine) {
          setExistingReview(mine);
          setRating(mine.rating);
          setText(mine.reviewText);
        } else {
          setExistingReview(null);
          setRating(0);
          setText("");
        }
      })
      .catch(() => {})
      .finally(() => setLoadingExisting(false));
  }, [selectedItem, userId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!selectedItem) { setError("Please select a product."); return; }

    const validation = validateReviewForm({ rating, reviewText: text });
    if (!validation.valid) {
      setError(validation.errors.rating || validation.errors.reviewText);
      return;
    }
    const trimmed = validation.cleanedText;
    if (trimmed.length < 5) { setError("Review must be at least 5 characters long."); return; }
    if (trimmed.length > 500) { setError("Review cannot exceed 500 characters."); return; }

    const pid = extractProductId(selectedItem.productId || selectedItem.clothId || selectedItem._id || selectedItem.productName);
    if (!pid) { setError("Invalid product reference."); return; }

    setSubmitting(true);
    try {
      if (existingReview) {
        await reviewsApi.update(existingReview._id, { 
          rating, 
          reviewText: trimmed,
          orderId: order._id
        });
        showToast("Review updated successfully! ✨");
      } else {
        await reviewsApi.create({
          productId: pid,
          productName: selectedItem.productName,
          orderId: order._id,
          rating,
          reviewText: trimmed,
        });
        showToast("Review submitted! Thank you 🎉");
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to submit review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!existingReview) return;
    if (!window.confirm("Are you sure you want to delete this review?")) return;
    
    setSubmitting(true);
    setError("");
    try {
      await reviewsApi.remove(existingReview._id);
      showToast("Review deleted successfully! 🗑️");
      onSuccess();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || "Failed to delete review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose} />
      <div className="modal-dialog review-modal" role="dialog" aria-modal="true" aria-label="Write Review">
        {/* Header */}
        <div className="modal-header">
          <div className="modal-header__left">
            <FiStar className="modal-header__icon" />
            <div>
              <h2 className="modal-title">
                {existingReview ? "Edit Your Review" : "Write a Review"}
              </h2>
              <p className="modal-subtitle">Order #{order?.orderId}</p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </div>

        <div className="modal-body">
          {/* Product selector when multiple items */}
          {eligibleItems.length > 1 && (
            <div className="review-product-picker">
              <p className="review-section-label">Select product to review</p>
              <div className="review-products-grid">
                {eligibleItems.map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`review-product-btn ${selectedItem === item ? "review-product-btn--selected" : ""}`}
                    onClick={() => setSelectedItem(item)}
                  >
                    {item.image && (
                      <img src={item.image} alt={item.productName} className="review-product-img" />
                    )}
                    <span className="review-product-name">{item.productName}</span>
                    {selectedItem === item && <span className="review-product-check">✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Selected product preview */}
          {selectedItem && (
            <div className="review-product-preview">
              {selectedItem.image && (
                <img src={selectedItem.image} alt={selectedItem.productName} className="review-preview-img" />
              )}
              <div>
                <p className="review-preview-name">{selectedItem.productName}</p>
                {selectedItem.size && (
                  <p className="review-preview-meta">Size: {selectedItem.size}</p>
                )}
              </div>
            </div>
          )}

          {loadingExisting && (
            <div className="review-loading">
              <FiRefreshCw className="spin-icon" /> Checking existing review…
            </div>
          )}

          {existingReview && !loadingExisting && (
            <div className="review-existing-badge">
              <FiCheckCircle /> You already reviewed this product. You can update it below.
            </div>
          )}

          {/* Review form */}
          <form onSubmit={handleSubmit} className="review-form">
            <div className="review-form__section">
              <label className="review-section-label">Your Rating *</label>
              <StarInput value={rating} onChange={setRating} />
            </div>

            <div className="review-form__section">
              <label className="review-section-label" htmlFor="review-text">
                Your Review *
              </label>
              <textarea
                id="review-text"
                className="review-textarea"
                rows={5}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Share your experience with this product…"
                maxLength={500}
              />
              <p className={`review-char-count ${text.length > 450 ? "review-char-count--warn" : ""}`}>
                {text.length} / 500
              </p>
            </div>

            {error && (
              <div className="review-error">
                <FiAlertTriangle /> {error}
              </div>
            )}

            <div className="modal-footer">
              <button type="button" className="btn btn--ghost" onClick={onClose} disabled={submitting} style={{ flex: existingReview ? 0.8 : 1 }}>
                Cancel
              </button>
              <button type="submit" className="btn btn--primary" disabled={submitting || !selectedItem} style={{ flex: 1.5 }}>
                {submitting ? (
                  <><FiRefreshCw className="spin-icon" /> Submitting…</>
                ) : existingReview ? (
                  <><FiStar /> Update Review</>
                ) : (
                  <><FiStar /> Submit Review</>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────────
   CANCEL CONFIRMATION MODAL
───────────────────────────────────────────── */
function CancelModal({ order, countdown, onConfirm, onClose, loading }) {
  return (
    <>
      <div className="modal-overlay" onClick={onClose} />
      <div className="modal-dialog cancel-modal" role="dialog" aria-modal="true">
        <div className="modal-header">
          <div className="modal-header__left">
            <FiAlertTriangle className="modal-header__icon modal-header__icon--warn" />
            <h2 className="modal-title">Cancel Order?</h2>
          </div>
          <button className="modal-close" onClick={onClose} disabled={loading} aria-label="Close">
            <FiX />
          </button>
        </div>

        <div className="modal-body">
          <div className="cancel-order-info">
            <div className="cancel-row">
              <span className="cancel-label">Order ID</span>
              <span className="cancel-value cancel-value--mono">{order?.orderId}</span>
            </div>
            <div className="cancel-row">
              <span className="cancel-label">Status</span>
              <StatusBadge status={order?.orderStatus} size="sm" />
            </div>
            <div className="cancel-row">
              <span className="cancel-label">Amount</span>
              <span className="cancel-value cancel-value--bold">{fmt(order?.totalAmount)}</span>
            </div>
            <div className="cancel-row cancel-row--highlight">
              <span className="cancel-label">Time Remaining</span>
              <span className={`cancel-countdown ${countdown === "0m" ? "cancel-countdown--urgent" : ""}`}>
                ⏱ {countdown}
              </span>
            </div>
          </div>

          <div className="cancel-warning">
            <strong>Important:</strong> You can only cancel within 3 hours of placing your order.
            Once cancelled, you will need to place a new order.
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={loading}>
            Keep Order
          </button>
          <button className="btn btn--danger" onClick={onConfirm} disabled={loading}>
            {loading ? <><FiRefreshCw className="spin-icon" /> Cancelling…</> : <><FiX /> Cancel Order</>}
          </button>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────────
   ORDER DETAIL PANEL
───────────────────────────────────────────── */
function OrderDetailPanel({ order, onClose, userId, onReviewSuccess, showToast, reviewedProductIds = new Set() }) {
  const [showReviewModal, setShowReviewModal] = useState(false);
  const payStatus = getPaymentDisplay(order);
  const items = Array.isArray(order?.items) ? order.items : [];
  const timeline = getTrackingTimeline(order?.trackingHistory, order?.trackingStatus || "Placed");
  const isDelivered = order?.orderStatus === "Delivered";

  // Check if all delivered items are reviewed
  const orderProductIds = (order?.items || [])
    .map((item) => extractProductId(item.productId))
    .filter(Boolean);

  const allReviewed = orderProductIds.length > 0 &&
    orderProductIds.every((id) => reviewedProductIds.has(id));

  return (
    <>
      <div className="detail-panel">
        {/* Panel header */}
        <div className="detail-panel__header">
          <div>
            <p className="detail-panel__eyebrow">Order Summary</p>
            <p className="detail-panel__id">{order?.orderId}</p>
          </div>
          <button onClick={onClose} className="detail-panel__close" aria-label="Close panel">
            <FiX />
          </button>
        </div>

        <div className="detail-panel__scroll">
          {/* Status badges */}
          <div className="detail-badges">
            <StatusBadge status={order?.orderStatus} />
            <span className={`payment-badge ${payStatus === "Paid" ? "payment-badge--paid" : ""}`}>
              {payStatus}
            </span>
          </div>

          {/* Customer info */}
          <section className="detail-section">
            <h4 className="detail-section__title">Customer Details</h4>
            <div className="detail-info-rows">
              <div className="detail-info-row">
                <FiUser className="detail-info-icon" />
                <div>
                  <p className="detail-info-label">Customer</p>
                  <p className="detail-info-value">{order?.customerName || "—"}</p>
                </div>
              </div>
              <div className="detail-info-row">
                <FiMapPin className="detail-info-icon" />
                <div>
                  <p className="detail-info-label">Shipping Address</p>
                  <p className="detail-info-value">{order?.shippingAddress || "—"}</p>
                </div>
              </div>
              <div className="detail-info-row">
                <FiPhone className="detail-info-icon" />
                <div>
                  <p className="detail-info-label">Contact</p>
                  <p className="detail-info-value">{order?.customerPhone || "—"}</p>
                  <p className="detail-info-value detail-info-value--muted">{order?.customerEmail || "—"}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Order items */}
          <section className="detail-section">
            <h4 className="detail-section__title">Order Items</h4>
            <div className="detail-items">
              {items.map((item, i) => (
                <div key={i} className="detail-item">
                  <div className="detail-item__img-wrap">
                    {item.image
                      ? <img src={item.image} alt={item.productName} className="detail-item__img" />
                      : <div className="detail-item__img-placeholder"><FiPackage /></div>
                    }
                  </div>
                  <div className="detail-item__info">
                    <p className="detail-item__name">{item.productName}</p>
                    <div className="detail-item__meta">
                      {item.size && <span className="detail-item__tag">Size: {item.size}</span>}
                      {item.color && <span className="detail-item__tag">Color: {item.color}</span>}
                      <span className="detail-item__qty">Qty: {item.quantity}</span>
                    </div>
                  </div>
                  <p className="detail-item__price">{fmt(item.price * item.quantity)}</p>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="detail-totals">
              <div className="detail-total-row">
                <span>Subtotal</span>
                <span>{fmt(order?.totalAmount)}</span>
              </div>
              <div className="detail-total-row detail-total-row--grand">
                <span>Grand Total</span>
                <span>{fmt(order?.totalAmount)}</span>
              </div>
              <div className="detail-total-row detail-total-row--payment">
                <span>Payment</span>
                <span>{order?.paymentMethod || "COD"} · {payStatus}</span>
              </div>
            </div>
          </section>

          {/* Tracking timeline */}
          <section className="detail-section">
            <h4 className="detail-section__title">Shipment Tracking</h4>
            <TrackingTimeline order={order} />
          </section>

          {/* Panel actions */}
          <div className="detail-actions">
            {isDelivered && !allReviewed && (
              <button
                className="btn btn--primary btn--full"
                onClick={() => setShowReviewModal(true)}
              >
                <FiStar /> Write Review
              </button>
            )}
            {isDelivered && allReviewed && (
              <span className="btn btn--reviewed btn--full" title="You've reviewed this order">
                <FiCheckCircle /> Reviewed
              </span>
            )}
            <button
              className="btn btn--outline btn--full"
              onClick={() => window.open(ordersApi.invoiceUrl(order?._id), "_blank", "noopener,noreferrer")}
            >
              <FiDownload /> Download Invoice
            </button>
            <a
              href="mailto:support@swagclothing.lk"
              className="btn btn--ghost btn--full"
            >
              <FiMessageSquare /> Contact Support
            </a>
          </div>
        </div>
      </div>

      {showReviewModal && (
        <ReviewModal
          order={order}
          userId={userId}
          onClose={() => setShowReviewModal(false)}
          onSuccess={onReviewSuccess}
          showToast={showToast}
        />
      )}
    </>
  );
}

/* ─────────────────────────────────────────────
   ORDER CARD ACTION BUTTONS
   Condition-based logic:
   - Not Delivered → View Products + Track
   - Delivered, not reviewed → View Products + Write Review (primary)
   - Delivered, reviewed → View Products + Reviewed (disabled)
───────────────────────────────────────────── */
function OrderCardActions({ order, onTrack, onCancel, onViewProducts, onReview, reviewedProductIds, userId }) {
  const isDelivered = order.orderStatus === "Delivered";
  const isCancelled = order.orderStatus === "Cancelled";
  const canCancelNow = canCancel(order);
  const timeLeft = getRemainingTime(order);

  // Check if all delivered items are reviewed
  const orderProductIds = (order?.items || [])
    .map((item) => extractProductId(item.productId))
    .filter(Boolean);

  const allReviewed = orderProductIds.length > 0 &&
    orderProductIds.every((id) => reviewedProductIds.has(id));

  return (
    <div className="card-actions">
      {/* View Products — always shown */}
      <button
        className="card-btn card-btn--secondary"
        onClick={(e) => { e.stopPropagation(); onViewProducts(order); }}
        title="View ordered products"
      >
        <FiEye /> View Products
      </button>

      {/* Track — for non-cancelled orders */}
      {!isCancelled && (
        <button
          className="card-btn card-btn--secondary"
          onClick={(e) => { e.stopPropagation(); onTrack(order.orderId); }}
          title="Track this order"
        >
          <FiTruck /> Track
        </button>
      )}

      {/* Review logic for delivered orders */}
      {isDelivered && !allReviewed && (
        <button
          className="card-btn card-btn--primary"
          onClick={(e) => { e.stopPropagation(); onReview(order); }}
          title="Write a review"
        >
          <FiStar /> Write Review
        </button>
      )}

      {isDelivered && allReviewed && (
        <span className="card-btn card-btn--reviewed" title="You've reviewed this order">
          <FiCheckCircle /> Reviewed
        </span>
      )}

      {/* Cancel logic */}
      {!isCancelled && !isDelivered && (
        canCancelNow ? (
          <button
            className="card-btn card-btn--danger"
            onClick={(e) => { e.stopPropagation(); onCancel(order); }}
            title={`Cancel order (${timeLeft} left)`}
          >
            <FiX /> Cancel <span className="card-btn__timer">({timeLeft})</span>
          </button>
        ) : (
          <span className="card-btn card-btn--disabled" title="Cancellation window expired">
            <FiClock /> Cancel unavailable
          </span>
        )
      )}

      {isCancelled && (
        <span className="card-btn card-btn--cancelled">
          ✕ Cancelled
        </span>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────
   MAIN PAGE
───────────────────────────────────────────── */
export default function MyOrdersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  /* State */
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeOrder, setActiveOrder] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [countdown, setCountdown] = useState("");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [trackResult, setTrackResult] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  /* Map of productId → reviewId for current user */
  const [reviewedProductIds, setReviewedProductIds] = useState(new Set());

  const toastRef = useRef(null);
  const countdownRef = useRef(null);

  /* ── Data fetching ── */
  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ordersApi.myOrders();
      const safe = Array.isArray(data) ? data : [];
      setOrders(safe);
      setActiveOrder((cur) =>
        cur ? safe.find((o) => o._id === cur._id) || null : null
      );
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  /* ── Load user's existing reviews for all delivered product IDs ── */
  useEffect(() => {
    if (!user?._id || orders.length === 0) return;

    const deliveredOrders = orders.filter((o) => o.orderStatus === "Delivered");
    if (deliveredOrders.length === 0) return;

    const productIds = [
      ...new Set(
        deliveredOrders.flatMap((o) =>
          (o.items || []).map((item) => extractProductId(item.productId)).filter(Boolean)
        )
      ),
    ];

    // Fetch reviews per product and collect user's reviewed ones
    Promise.allSettled(
      productIds.map((pid) =>
        reviewsApi.forProduct(pid).then((data) => {
          const reviews = data?.reviews || data || [];
          const mine = Array.isArray(reviews)
            ? reviews.find((r) => String(r.userId) === String(user._id))
            : null;
          return mine ? pid : null;
        })
      )
    ).then((results) => {
      const reviewed = new Set(
        results
          .filter((r) => r.status === "fulfilled" && r.value)
          .map((r) => r.value)
      );
      setReviewedProductIds(reviewed);
    });
  }, [orders, user]);

  /* ── Toast helper ── */
  const showToast = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    if (toastRef.current) clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast({ msg: "", type: "success" }), 3500);
  }, []);

  /* ── Cancel countdown ── */
  useEffect(() => {
    if (!cancelTarget) { clearInterval(countdownRef.current); return; }
    const tick = () => setCountdown(getRemainingTime(cancelTarget) || "0m");
    tick();
    countdownRef.current = setInterval(tick, 1000);
    return () => clearInterval(countdownRef.current);
  }, [cancelTarget]);

  /* ── Metrics ── */
  const metrics = useMemo(() => ({
    total: orders.length,
    pending: orders.filter((o) => o.orderStatus === "Pending").length,
    delivered: orders.filter((o) => o.orderStatus === "Delivered").length,
    totalSpent: orders
      .filter((o) => o.orderStatus !== "Cancelled")
      .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0),
  }), [orders]);

  /* ── Handlers ── */
  const handleTrackOrder = async (orderId) => {
    setTrackLoading(true);
    try {
      const result = await ordersApi.trackByOrderId(orderId);
      setTrackResult(result);
    } catch {
      showToast("Could not load tracking info.", "error");
    } finally {
      setTrackLoading(false);
    }
  };

  const handleViewProducts = (order) => {
    const ids = (order.items || [])
      .map((item) => extractProductId(item.productId))
      .filter(Boolean);
    if (ids.length === 1) {
      navigate(`/order/${ids[0]}`);
    } else if (ids.length > 1) {
      navigate(`/collection?products=${ids.join(",")}&orderNum=${order.orderId}`);
    } else {
      showToast("No product details found for this order.", "error");
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    try {
      await ordersApi.cancelOrder(cancelTarget._id, "Customer cancelled order");
      showToast("Order cancelled successfully.");
      setCancelTarget(null);
      fetchOrders();
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to cancel order.", "error");
    } finally {
      setCancelLoading(false);
    }
  };

  const copyOrderId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      showToast("Order ID copied!");
    } catch {}
  };

  /* ── Render ── */
  return (
    <div className="mop-page">
      {/* ── Toast ── */}
      {toast.msg && (
        <div className={`mop-toast ${toast.type === "error" ? "mop-toast--error" : ""}`}>
          {toast.type === "error" ? <FiAlertTriangle /> : <FiCheckCircle />}
          {toast.msg}
        </div>
      )}

      <div className="mop-inner">
        {/* ── Header ── */}
        <header className="mop-header">
          <div className="mop-header__text">
            <h1 className="mop-title">My Orders</h1>
            <p className="mop-subtitle">Track shipments, manage orders, and share your reviews.</p>
          </div>
          <button
            className="mop-refresh-btn"
            onClick={fetchOrders}
            disabled={loading}
            title="Refresh orders"
            aria-label="Refresh orders"
          >
            <FiRefreshCw className={loading ? "spin-icon" : ""} />
            <span>{loading ? "Loading…" : "Refresh"}</span>
          </button>
        </header>

        {/* ── Metric Cards ── */}
        <section className="mop-metrics">
          <MetricCard label="Total Orders" value={metrics.total} icon={<FiPackage />} />
          <MetricCard label="Pending" value={metrics.pending} icon={<FiClock />} />
          <MetricCard label="Delivered" value={metrics.delivered} icon={<FiCheckCircle />} />
          <MetricCard
            label="Total Spent"
            value={fmt(metrics.totalSpent)}
            icon={<FiZap />}
            accent
          />
        </section>

        {/* ── Tracking lookup result (from Track button) ── */}
        {trackResult && (
          <div className="track-result-card">
            <div className="track-result-card__header">
              <div>
                <p className="track-result-card__title">Tracking — Order {trackResult.orderId}</p>
                <StatusBadge status={trackResult.orderStatus} size="sm" />
              </div>
              <button className="icon-btn" onClick={() => setTrackResult(null)} aria-label="Close">
                <FiX />
              </button>
            </div>
            <TrackingTimeline order={trackResult} />
          </div>
        )}

        {/* ── Split Layout ── */}
        <div className="mop-split">
          {/* LEFT: Order History */}
          <section className="mop-left">
            <h2 className="mop-section-title">Order History</h2>

            {loading ? (
              <div className="mop-order-list">
                {[1, 2, 3].map((k) => <SkeletonCard key={k} />)}
              </div>
            ) : orders.length === 0 ? (
              <div className="mop-empty">
                <div className="mop-empty__icon">🛍️</div>
                <h3 className="mop-empty__title">No orders yet</h3>
                <p className="mop-empty__sub">When you place an order it will appear here.</p>
                <button className="btn btn--primary" onClick={() => navigate("/collection")}>
                  Start Shopping
                </button>
              </div>
            ) : (
              <div className="mop-order-list">
                {orders.map((order) => {
                  const isSelected = activeOrder?._id === order._id;
                  const orderItems = Array.isArray(order.items) ? order.items : [];
                  const statusCfg = STATUS_CONFIG[order.orderStatus] || STATUS_CONFIG.Pending;

                  return (
                    <article
                      key={order._id}
                      className={`order-card ${isSelected ? "order-card--selected" : ""}`}
                      onClick={() => setActiveOrder(isSelected ? null : order)}
                      style={{ "--accent-color": statusCfg.dot }}
                    >
                      {/* Left accent border */}
                      <div className="order-card__accent" />

                      <div className="order-card__body">
                        {/* Top row: ID + status + price */}
                        <div className="order-card__top">
                          <div className="order-card__id-row">
                            <span className="order-card__id">{order.orderId}</span>
                            <button
                              className="icon-btn icon-btn--sm"
                              onClick={(e) => { e.stopPropagation(); copyOrderId(order.orderId); }}
                              title="Copy order ID"
                            >
                              <FiCopy />
                            </button>
                          </div>
                          <div className="order-card__right">
                            <p className="order-card__price">{fmt(order.totalAmount)}</p>
                            <FiChevronRight
                              className={`order-card__chevron ${isSelected ? "order-card__chevron--active" : ""}`}
                            />
                          </div>
                        </div>

                        {/* Meta row */}
                        <div className="order-card__meta">
                          <StatusBadge status={order.orderStatus} size="sm" />
                          <span className="order-card__date">
                            <FiClock className="inline-icon" /> {fmtDate(order.createdAt)}
                          </span>
                          <span className="order-card__items">
                            <FiPackage className="inline-icon" /> {orderItems.length} item{orderItems.length !== 1 ? "s" : ""}
                          </span>
                        </div>

                        {/* Product thumbnails + actions */}
                        <div className="order-card__bottom">
                          <div className="order-card__thumbs">
                            {orderItems.slice(0, 4).map((item, idx) => (
                              <img
                                key={idx}
                                src={item.image || "https://via.placeholder.com/48"}
                                alt={item.productName}
                                className="order-thumb"
                                title={item.productName}
                              />
                            ))}
                            {orderItems.length > 4 && (
                              <div className="order-thumb order-thumb--more">
                                +{orderItems.length - 4}
                              </div>
                            )}
                          </div>

                          <OrderCardActions
                            order={order}
                            onTrack={handleTrackOrder}
                            onCancel={setCancelTarget}
                            onViewProducts={handleViewProducts}
                            onReview={(o) => { setReviewTarget(o); }}
                            reviewedProductIds={reviewedProductIds}
                            userId={user?._id}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT: Order Detail Panel */}
          <aside className="mop-right">
            <div className="mop-right__sticky">
              {!activeOrder ? (
                <div className="mop-right__empty">
                  <div className="mop-right__empty-icon">
                    <FiPackage />
                  </div>
                  <h3>Select an order</h3>
                  <p>Click any order from the list to view its full details, tracking, and invoice.</p>
                </div>
              ) : (
                <OrderDetailPanel
                  order={activeOrder}
                  onClose={() => setActiveOrder(null)}
                  userId={user?._id}
                  onReviewSuccess={() => {
                    // Refresh reviewed status
                    const ids = (activeOrder?.items || [])
                      .map((item) => extractProductId(item.productId))
                      .filter(Boolean);
                    setReviewedProductIds((prev) => {
                      const next = new Set(prev);
                      ids.forEach((id) => next.add(id));
                      return next;
                    });
                  }}
                  showToast={showToast}
                  reviewedProductIds={reviewedProductIds}
                />
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* ── Cancel Modal ── */}
      {cancelTarget && (
        <CancelModal
          order={cancelTarget}
          countdown={countdown}
          onConfirm={handleConfirmCancel}
          onClose={() => setCancelTarget(null)}
          loading={cancelLoading}
        />
      )}

      {/* ── Review Modal (from card action) ── */}
      {reviewTarget && (
        <ReviewModal
          order={reviewTarget}
          userId={user?._id}
          onClose={() => setReviewTarget(null)}
          onSuccess={() => {
            const ids = (reviewTarget?.items || [])
              .map((item) => extractProductId(item.productId))
              .filter(Boolean);
            setReviewedProductIds((prev) => {
              const next = new Set(prev);
              ids.forEach((id) => next.add(id));
              return next;
            });
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
}
