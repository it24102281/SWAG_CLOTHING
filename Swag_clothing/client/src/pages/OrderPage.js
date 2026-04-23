import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiChevronDown, FiChevronUp, FiClock, FiPackage, FiRefreshCw, FiShield, FiShoppingBag, FiStar, FiTruck, FiX } from "react-icons/fi";
import { axiosInstance as axios, useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import useReviews from "../hooks/useReviews";
import { reviewsApi } from "../services/reviewsApi";
import { MAX_REVIEW_LENGTH, validateReviewForm } from "../utils/reviewValidation";
import { FiThumbsUp } from "react-icons/fi";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { dateStyle: "medium" });
};

const STAR_LABELS = ["Terrible", "Poor", "Okay", "Good", "Excellent"];

const SIZE_CHART_ROWS = [
  { size: "XS", length: "27", width: "21.5" },
  { size: "S", length: "28", width: "22.5" },
  { size: "M", length: "29", width: "23.5" },
  { size: "L", length: "30", width: "24.5" },
  { size: "XL", length: "31", width: "25.5" },
  { size: "XXL", length: "32", width: "26.5" },
];

function Stars({ value = 0, className = "", size = "text-sm" }) {
  const rating = Math.round(Number(value) || 0);
  return (
    <div className={`flex items-center gap-0.5 ${className}`} aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <FiStar
          key={index}
          className={`${size} ${index < rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`}
        />
      ))}
    </div>
  );
}

function SectionToggle({ title, active, onClick, icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left transition ${active ? "border-slate-300 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-900 hover:bg-slate-50"}`}
    >


      <span className="flex items-center gap-3">
        <span className={`text-lg ${active ? "text-white" : "text-slate-500"}`}>{icon}</span>
        <span className="text-sm font-semibold uppercase tracking-[0.18em]">{title}</span>
      </span>
      {active ? <FiChevronUp /> : <FiChevronDown />}
    </button>
  );
}

export default function OrderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { user } = useAuth();
  const { productReviews, averageRating, fetchProductReviews, submitReview, toggleHelpfulVote } = useReviews();

  const [cloth, setCloth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [openSection, setOpenSection] = useState("details");
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [hoverRating, setHoverRating] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [deletingReviewId, setDeletingReviewId] = useState(null);
  const [reviewErrors, setReviewErrors] = useState({ rating: "", reviewText: "", general: "" });
  const [stockError, setStockError] = useState("");
  const [eligibility, setEligibility] = useState({ canReview: false, initialized: false, message: "", alreadyReviewed: false });
  const [helpfulToast, setHelpfulToast] = useState("");

  useEffect(() => {
    if (!user) {
      alert("Please login to order items.");
      navigate("/auth");
      return;
    }

    const fetchCloth = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`/clothes/${id}`);
        const product = res.data?.data || res.data;
        setCloth(product);
        setQuantity(1);
        setSelectedSize(Array.isArray(product?.sizes) && product.sizes.length > 0 ? product.sizes[0] : "");
        setSelectedColor(Array.isArray(product?.colors) && product.colors.length > 0 ? product.colors[0] : "");
        setActiveImageIndex(0);
      } catch (err) {
        console.error("Failed to fetch item", err);
        alert("Failed to load product details");
      } finally {
        setLoading(false);
      }
    };

    const loadData = async () => {
      await fetchCloth();
      try {
        await fetchProductReviews(id);
      } catch (err) {
        console.error("Failed to fetch reviews:", err);
      }
      
      try {
        if (user) {
          const eligData = await reviewsApi.checkEligibility(id);
          setEligibility({ ...eligData, initialized: true });
        } else {
          setEligibility({ canReview: false, initialized: true, message: "Please login to review." });
        }
      } catch (err) {
        console.error("Failed to check review eligibility:", err);
        setEligibility({ canReview: false, initialized: true, message: "Could not verify eligibility." });
      }
    };

    loadData();
  }, [id, navigate, user, fetchProductReviews]);

  const images = useMemo(() => {
    if (!cloth) return [];
    const gallery = [];
    if (Array.isArray(cloth.images)) {
      cloth.images.forEach((entry) => {
        if (!entry) return;
        if (typeof entry === "string") {
          gallery.push({ url: entry, alt: cloth.name || "Product image" });
          return;
        }
        if (entry.url) {
          gallery.push({ url: entry.url, alt: entry.alt || cloth.name || "Product image" });
        }
      });
    }
    if (cloth.image) {
      gallery.unshift({ url: cloth.image, alt: cloth.name || "Product image" });
    }
    return Array.from(new Map(gallery.filter((entry) => entry.url).map((entry) => [entry.url, entry])).values());
  }, [cloth]);

  const activeImage = images[activeImageIndex] || images[0] || null;
  const sizeGuide = Array.isArray(cloth?.sizeGuide) ? cloth.sizeGuide : [];
  const details = Array.isArray(cloth?.details) && cloth.details.length > 0
    ? cloth.details
    : cloth?.description
      ? String(cloth.description).split("\n").map((item) => item.trim()).filter(Boolean)
      : [];
  const fabricCare = Array.isArray(cloth?.fabricCare) ? cloth.fabricCare : [];
  const shippingReturns = Array.isArray(cloth?.shippingReturns) ? cloth.shippingReturns : [];
  const colors = Array.isArray(cloth?.colors) ? cloth.colors.filter(Boolean) : [];
  const sizes = Array.isArray(cloth?.sizes) ? cloth.sizes.filter(Boolean) : [];
  const ratingAverage = Number(cloth?.ratingAverage || averageRating || 0);
  const reviewCount = Number(cloth?.reviewCount || productReviews.length || 0);
  const price = Number(cloth?.price || 0);
  const discountPercentage = Number(cloth?.discount || 0);
  const discountedPrice = discountPercentage > 0 ? price - (price * discountPercentage / 100) : price;
  const total = discountedPrice * quantity;
  const isOutOfStock = Boolean(cloth?.isOutOfStock) || Number(cloth?.stock || cloth?.quantity || 0) <= 0;

  const currentMaxStock = useMemo(() => {
    let max = Number(cloth?.stock || cloth?.quantity || 0);
    if (cloth?.variants && Array.isArray(cloth.variants)) {
      const variant = cloth.variants.find(v => v.size === selectedSize);
      if (variant) {
        max = Number(variant.stock || 0);
      }
    }
    return max;
  }, [cloth, selectedSize]);

  useEffect(() => {
    if (quantity > currentMaxStock && currentMaxStock > 0) {
      setQuantity(currentMaxStock);
    }
    setStockError("");
  }, [currentMaxStock, quantity]);

  const increment = () => {
    if (quantity < currentMaxStock) {
      setQuantity((prev) => prev + 1);
      setStockError("");
    } else {
      setStockError(`Only ${currentMaxStock} items available in stock.`);
    }
  };

  const decrement = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
      setStockError("");
    }
  };

  const handleAddToCart = () => {
    if (!selectedSize) {
      alert("Please select a size");
      return;
    }

    if (colors.length > 0 && !selectedColor) {
      alert("Please select a color");
      return;
    }

    if (currentMaxStock <= 0) {
      alert("This size is out of stock");
      return;
    }

    if (quantity > currentMaxStock) {
      setStockError(`Only ${currentMaxStock} items available for this size.`);
      return;
    }

    addItem(cloth, selectedSize, quantity, selectedColor, currentMaxStock);
    alert("Item added to cart!");
    navigate("/cart");
  };

  const handleSubmitReview = async () => {
    const validation = validateReviewForm({ rating, reviewText });
    if (!validation.valid) {
      setReviewErrors({ ...validation.errors, general: "" });
      return;
    }

    setSubmittingReview(true);
    setReviewErrors({ rating: "", reviewText: "", general: "" });
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        alert("Please login to submit a review");
        navigate("/auth");
        return;
      }

      if (editingReviewId) {
        await axios.put(`/reviews/${editingReviewId}`, { rating, reviewText: validation.cleanedText });
      } else {
        await submitReview(
          {
            productId: id,
            productName: cloth.name,
            rating,
            reviewText: validation.cleanedText,
          },
          token
        );
      }

      setReviewSuccess(true);
      setRating(0);
      setReviewText("");
      setEditingReviewId(null);
      setShowReviewForm(false);
      await fetchProductReviews(id);
      window.setTimeout(() => setReviewSuccess(false), 2500);
    } catch (err) {
      console.error("Failed to submit review:", err);
      const backendErrors = err.response?.data?.errors;
      if (Array.isArray(backendErrors) && backendErrors.length > 0) {
        const nextErrors = { rating: "", reviewText: "", general: "" };
        backendErrors.forEach((item) => {
          if (item.field === "rating") {
            nextErrors.rating = item.message;
          }
          if (item.field === "reviewText") {
            nextErrors.reviewText = item.message;
          }
        });

        if (!nextErrors.rating && !nextErrors.reviewText) {
          nextErrors.general = err.response?.data?.error || "Failed to submit review";
        }
        setReviewErrors(nextErrors);
      } else {
        setReviewErrors({ rating: "", reviewText: "", general: err.response?.data?.error || "Failed to submit review" });
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleEditReview = (review) => {
    setEditingReviewId(review._id);
    setRating(review.rating);
    setReviewText(review.reviewText);
    setReviewErrors({ rating: "", reviewText: "", general: "" });
    setShowReviewForm(true);
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm("Are you sure you want to delete this review?")) return;

    setDeletingReviewId(reviewId);
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`/reviews/${reviewId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      await fetchProductReviews(id);
      
      setEligibility(prev => ({ ...prev, alreadyReviewed: false, existingReviewId: null }));
      setShowReviewForm(false);
      setEditingReviewId(null);
      setRating(0);
      setReviewText("");

      alert("Review deleted successfully!");
    } catch (err) {
      console.error("Failed to delete review:", err);
      alert(err.response?.data?.error || "Failed to delete review");
    } finally {
      setDeletingReviewId(null);
    }
  };

  if (loading || !cloth) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-4 py-12">
        <div className="rounded-3xl border border-slate-200 bg-white px-6 py-5 text-sm font-medium text-slate-600 shadow-sm">
          Loading product details...
        </div>
      </div>
    );
  }

  const reviewTimeline = Array.isArray(productReviews) ? productReviews : [];

  return (
    <div className="relative min-h-screen bg-white px-4 py-6 sm:px-6 lg:px-8">
      <div className="relative mx-auto max-w-7xl">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <FiArrowLeft /> Back
        </button>

        <div className="grid gap-12 lg:grid-cols-2">
          <section className="rounded-[2rem] border border-slate-200/80 bg-white/90 p-4 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="overflow-hidden rounded-[1.5rem] bg-slate-100">
              <div className="relative">
                <img
                  src={activeImage?.url || cloth.image}
                  alt={activeImage?.alt || cloth.name}
                  className="aspect-square w-full object-cover"
                />
                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-950/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
                    {cloth.brand || "SWAG"}
                  </span>
                  {(cloth.featured || cloth.isFeatured) ? (
                    <span className="rounded-full bg-amber-400/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-950">
                      Featured
                    </span>
                  ) : null}
                  {(cloth.bestSeller || cloth.isBestSeller) ? (
                    <span className="rounded-full bg-slate-900/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
                      Best Seller
                    </span>
                  ) : null}
                  {isOutOfStock ? (
                    <span className="rounded-full bg-rose-500/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-white">
                      Out of Stock
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {images.length > 1 ? (
              <div className="mt-4 grid grid-cols-5 gap-3">
                {images.map((image, index) => (
                  <button
                    key={`${image.url}-${index}`}
                    onClick={() => setActiveImageIndex(index)}
                    className={`relative flex aspect-square items-center justify-center overflow-hidden rounded-md border-2 bg-slate-50 transition-all ${index === activeImageIndex ? "border-slate-900 shadow-sm z-10" : "border-slate-200 hover:border-slate-400"}`}
                  >
                    <img src={image.url} alt={image.alt} className="h-full w-full object-contain p-1" />
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              <span>{cloth.category || "Collection"}</span>
              <span>•</span>
              <span>{cloth.gender || (Array.isArray(cloth.genders) ? cloth.genders.join(", ") : "Unisex")}</span>
              <span>•</span>
              <span>{cloth.productId || cloth._id}</span>
            </div>

            <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{cloth.name}</h1>
            {cloth.subtitle ? <p className="mt-2 text-base text-slate-600">{cloth.subtitle}</p> : null}

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                {cloth.discount ? (
                  <>
                    <div className="text-3xl font-black text-slate-950">{formatCurrency(discountedPrice)}</div>
                    <div className="text-lg text-slate-400 line-through">{formatCurrency(price)}</div>
                  </>
                ) : (
                  <div className="text-3xl font-black text-slate-950">{formatCurrency(price)}</div>
                )}
              </div>
              {cloth.discount ? (
                <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                  {cloth.discount}% off
                </span>
              ) : null}
              <div className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1 ring-1 ring-slate-200">
                <Stars value={ratingAverage} />
                <span className="text-sm font-semibold text-slate-700">{ratingAverage.toFixed(1)}</span>
                <span className="text-xs text-slate-500">({reviewCount} reviews)</span>
              </div>
            </div>

            <p className="mt-5 max-w-2xl text-sm leading-6 text-slate-600">
              {cloth.description || "Crafted for everyday wear with a clean finish and modern fit."}
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-slate-500"><FiPackage /> Stock</div>
                <p className="mt-2 text-lg font-bold text-slate-950">{Number(cloth.stock || cloth.quantity || 0)}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-slate-500"><FiTruck /> Delivery</div>
                <p className="mt-2 text-lg font-bold text-slate-950">3-5 days</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-2 text-slate-500"><FiShield /> Quality</div>
                <p className="mt-2 text-lg font-bold text-slate-950">Premium finish</p>
              </div>
            </div>

            {colors.length > 0 ? (
              <div className="mt-6">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Color</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${selectedColor === color ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {sizes.length > 0 ? (
              <div className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Size</p>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(true)}
                    className="bg-transparent border border-slate-300 text-black text-xs px-3 py-1.5 rounded font-semibold transition hover:bg-slate-100 hover:underline"
                  >
                    View size guide
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-3">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`min-w-16 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${selectedSize === size ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* Modern Stepper */}
              <div className="flex items-center gap-1">
                <button onClick={decrement} disabled={isOutOfStock} className="flex h-12 w-12 items-center justify-center rounded-md border border-slate-300 bg-transparent text-xl font-medium text-black transition hover:bg-slate-100 active:scale-95 disabled:pointer-events-none disabled:opacity-40">
                  −
                </button>
                <span className="flex h-12 w-12 items-center justify-center text-base font-bold text-slate-950">
                  {quantity}
                </span>
                <button onClick={increment} disabled={isOutOfStock} className="flex h-12 w-12 items-center justify-center rounded-md border border-slate-300 bg-transparent text-xl font-medium text-black transition hover:bg-slate-100 active:scale-95 disabled:pointer-events-none disabled:opacity-40">
                  +
                </button>
              </div>

              {/* Add to Cart button */}
              <button
                onClick={handleAddToCart}
                disabled={isOutOfStock || currentMaxStock <= 0}
                className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-lg bg-slate-950 px-6 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <FiShoppingBag className="text-lg" /> Add to Cart — {formatCurrency(total)}
              </button>
            </div>
            
            {stockError && (
              <p className="mt-2 text-sm font-medium text-rose-600">{stockError}</p>
            )}

            <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1 ring-1 ring-slate-200"><FiCheck /> Free pickup available</span>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1 ring-1 ring-slate-200"><FiClock /> Secure checkout</span>
            </div>
          </section>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <section className="space-y-4 rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Product Story</p>

            <SectionToggle
              title="Details"
              active={openSection === "details"}
              onClick={() => setOpenSection(openSection === "details" ? "" : "details")}
              icon={<FiPackage />}
            />
            {openSection === "details" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                {details.length > 0 ? (
                  <ul className="space-y-2">
                    {details.map((item) => (
                      <li key={item} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-900" />{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No extra product details were provided for this item.</p>
                )}
              </div>
            ) : null}

            <SectionToggle
              title="Size Guide"
              active={showSizeGuide}
              onClick={() => setShowSizeGuide(true)}
              icon={<FiShield />}
            />
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              Click the size-guide button to open the measurement chart in a modal.
            </div>

            <SectionToggle
              title="Fabric Care"
              active={openSection === "care"}
              onClick={() => setOpenSection(openSection === "care" ? "" : "care")}
              icon={<FiRefreshCw />}
            />
            {openSection === "care" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                {fabricCare.length > 0 ? (
                  <ul className="space-y-2">
                    {fabricCare.map((item) => (
                      <li key={item} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-900" />{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>Wash gently, dry in shade, and iron on low heat.</p>
                )}
              </div>
            ) : null}

            <SectionToggle
              title="Shipping & Returns"
              active={openSection === "shipping"}
              onClick={() => setOpenSection(openSection === "shipping" ? "" : "shipping")}
              icon={<FiTruck />}
            />
            {openSection === "shipping" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                {shippingReturns.length > 0 ? (
                  <ul className="space-y-2">
                    {shippingReturns.map((item) => (
                      <li key={item} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-slate-900" />{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>Standard delivery in 3-5 business days. Returns accepted for manufacturing defects and size issues within policy limits.</p>
                )}
              </div>
            ) : null}
          </section>

          <section className="rounded-[2rem] border border-slate-200/80 bg-white/90 p-6 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Customer Reviews</p>
                <h2 className="mt-1 text-2xl font-black text-slate-950">What shoppers say</h2>
              </div>
              {user ? (
                (() => {
                  const hasReviewed = eligibility.alreadyReviewed || reviewTimeline.find((r) => String(r.userId) === String(user._id));
                  if (hasReviewed) {
                    return (
                      <div className="flex flex-row justify-end items-center gap-[12px]">
                        <button
                          onClick={() => {
                            const reviewItem = typeof hasReviewed === 'object' ? hasReviewed : reviewTimeline.find((r) => String(r._id) === String(eligibility.existingReviewId));
                            if (reviewItem) {
                              handleEditReview(reviewItem);
                            } else {
                              alert("Cannot find your review to edit.");
                            }
                          }}
                          className="bg-white text-[#0B1F3A] border border-[#0B1F3A] rounded-[10px] px-[20px] py-[10px] font-semibold transition-all duration-200 ease-in-out hover:bg-[#0B1F3A] hover:text-white uppercase tracking-[0.5px] text-[13px]"
                        >
                          EDIT YOUR REVIEW
                        </button>
                      </div>
                    );
                  }
                  
                  if (!eligibility.initialized) {
                    return <span className="text-sm font-semibold text-slate-400">Verifying...</span>;
                  }
                  
                  if (!eligibility.canReview) {
                    return null;
                  }
                  
                  return (
                    <button
                      onClick={() => {
                        setShowReviewForm((prev) => !prev);
                        setReviewErrors({ rating: "", reviewText: "", general: "" });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      {showReviewForm ? "Close Review Form" : "Write a Review"}
                    </button>
                  );
                })()
              ) : (
                <button
                  onClick={() => navigate("/auth")}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Login to Review
                </button>
              )}
            </div>

            <div className="mt-5 grid gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
              <div className="text-center">
                <div className="text-5xl font-black text-slate-950">{ratingAverage.toFixed(1)}</div>
                <Stars value={ratingAverage} className="mt-2 justify-center" size="text-base" />
                <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-500">Based on {reviewCount} reviews</p>
              </div>
              <div className="space-y-2 text-sm text-slate-600">
                {[5, 4, 3, 2, 1].map((score) => {
                  const count = reviewTimeline.filter((review) => Math.round(Number(review.rating) || 0) === score).length;
                  const percentage = reviewTimeline.length ? Math.round((count / reviewTimeline.length) * 100) : 0;
                  return (
                    <div key={score} className="flex items-center gap-3">
                      <span className="w-8 font-semibold text-slate-700">{score}★</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div className="h-full rounded-full bg-slate-950" style={{ width: `${percentage}%` }} />
                      </div>
                      <span className="w-10 text-right text-xs text-slate-500">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {reviewSuccess ? (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
                Your review was saved successfully.
              </div>
            ) : null}

            {showReviewForm ? (
              <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-slate-950">{editingReviewId ? "Edit Review" : "Write a Review"}</h3>
                  <button
                    onClick={() => {
                      setShowReviewForm(false);
                      setEditingReviewId(null);
                      setRating(0);
                      setReviewText("");
                      setReviewErrors({ rating: "", reviewText: "", general: "" });
                    }}
                    className="flex items-center gap-1 bg-[rgba(11,31,58,0.08)] rounded-[50px] px-[12px] py-[6px] text-[#0B1F3A] font-medium transition-all duration-200 ease-in-out hover:bg-[rgba(11,31,58,0.15)] cursor-pointer text-sm"
                  >
                    <FiX /> CLOSE
                  </button>
                </div>

                <div className="mb-4">
                  <p className="mb-2 text-sm font-semibold text-slate-700">Your rating</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => {
                          setRating(star);
                          setReviewErrors((prev) => ({ ...prev, rating: "", general: "" }));
                        }}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        title={STAR_LABELS[star - 1]}
                        className={`rounded-[10px] border px-4 py-2 text-sm font-semibold transition-all duration-200 ease-in-out hover:scale-[1.1] flex items-center justify-center gap-1.5 ${star <= (hoverRating || rating) ? "border-[#FDDA0D] bg-[rgba(253,218,13,0.08)] text-[#e8c700]" : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-500"}`}
                      >
                        <span className="text-lg leading-none" style={{ color: star <= (hoverRating || rating) ? "#FDDA0D" : "inherit" }}>★</span> <span>{star}</span>
                      </button>
                    ))}
                  </div>
                  {reviewErrors.rating ? (
                    <p className="mt-2 text-sm font-medium text-rose-600">{reviewErrors.rating}</p>
                  ) : null}
                </div>

                <textarea
                  value={reviewText}
                  onChange={(e) => {
                    setReviewText(e.target.value.slice(0, MAX_REVIEW_LENGTH));
                    setReviewErrors((prev) => ({ ...prev, reviewText: "", general: "" }));
                  }}
                  placeholder="Share your experience with this product..."
                  maxLength={MAX_REVIEW_LENGTH}
                  className="w-full min-h-[144px] p-[12px] rounded-[10px] border border-[#ddd] bg-white text-sm text-slate-900 transition-all duration-200 ease-in-out outline-none focus:border-[#0B1F3A] focus:shadow-[0_0_0_3px_rgba(11,31,58,0.1)]"
                />
                {reviewErrors.reviewText ? (
                  <p className="mt-2 text-sm font-medium text-rose-600">{reviewErrors.reviewText}</p>
                ) : null}
                {reviewErrors.general ? (
                  <p className="mt-2 text-sm font-medium text-rose-600">{reviewErrors.general}</p>
                ) : null}
                <div className="mt-2 text-right text-xs text-slate-500">{reviewText.length}/{MAX_REVIEW_LENGTH} characters</div>

                <div className="mt-4 flex flex-row justify-end items-center gap-[12px]">
                  {editingReviewId && (
                    <button
                      onClick={() => handleDeleteReview(editingReviewId)}
                      disabled={deletingReviewId === editingReviewId || submittingReview}
                      className="bg-transparent text-[#e53935] border-[1.5px] border-[#e53935] rounded-[10px] px-[20px] py-[10px] font-semibold transition-all duration-200 ease-in-out hover:bg-[#e53935] hover:text-white hover:shadow-[0_4px_10px_rgba(229,57,53,0.2)] disabled:opacity-60 disabled:cursor-not-allowed uppercase tracking-[0.5px] text-[13px]"
                    >
                      {deletingReviewId === editingReviewId ? "DELETING..." : "DELETE REVIEW"}
                    </button>
                  )}
                  <button
                    onClick={handleSubmitReview}
                    disabled={submittingReview}
                    className="bg-[#0B1F3A] text-white border-none rounded-[10px] px-[20px] py-[10px] font-semibold tracking-[0.5px] shadow-[0_4px_12px_rgba(0,0,0,0.1)] transition-all duration-200 ease-in-out hover:bg-[#08172c] hover:scale-[1.03] active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed uppercase text-[13px]"
                  >
                    {submittingReview ? "SUBMITTING..." : editingReviewId ? "UPDATE REVIEW" : "SUBMIT REVIEW"}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Helpful toast notification */}
            {helpfulToast && (
              <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 transition">
                {helpfulToast}
              </div>
            )}

            <div className="mt-6 space-y-5">
              {reviewTimeline.length > 0 ? (
                reviewTimeline.map((review) => {
                  const isOwner = user && review.userId && String(review.userId) === String(user._id);
                  const adminResponseText = String(review.adminResponse || review.adminReply || "").trim();
                  const adminResponseDate = review.responseDate || review.adminReplyAt || null;
                  const badges = Array.isArray(review.reviewerBadges) ? review.reviewerBadges : [];
                  const initials = (review.userName || "U").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

                  const BADGE_META = {
                    top_reviewer:    { label: "Top Reviewer",    color: "#7c3aed", bg: "rgba(124,58,237,0.08)" },
                    fashion_expert:  { label: "Fashion Expert",  color: "#0369a1", bg: "rgba(3,105,161,0.08)" },
                    frequent_shopper:{ label: "Frequent Shopper",color: "#0F172A", bg: "rgba(15,23,42,0.07)" },
                    verified_buyer:  { label: "Verified Buyer",  color: "#166534", bg: "rgba(22,101,52,0.09)" },
                  };

                  const SENTIMENT_META = {
                    positive: { label: "Positive", color: "#166534", bg: "#dcfce7" },
                    neutral:  { label: "Neutral",  color: "#374151", bg: "#f3f4f6" },
                    negative: { label: "Negative", color: "#9b1c1c", bg: "#fee2e2" },
                  };

                  const sentimentMeta = SENTIMENT_META[review.sentiment] || SENTIMENT_META.neutral;

                  return (
                    <article
                      key={review._id}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                    >
                      {/* Header row */}
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3">
                          {/* Avatar */}
                          <div
                            style={{
                              width: 44, height: 44, borderRadius: "50%",
                              background: "linear-gradient(135deg, #0B1F3A 0%, #1e3a5f 100%)",
                              color: "#fff", display: "flex", alignItems: "center",
                              justifyContent: "center", fontWeight: 700, fontSize: 15,
                              flexShrink: 0, letterSpacing: "0.04em",
                            }}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-950">{review.userName}</span>
                              {/* Verified Buyer badge */}
                              {review.isVerifiedBuyer && (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, background: BADGE_META.verified_buyer.bg, color: BADGE_META.verified_buyer.color, borderRadius: 999, padding: "2px 10px", fontSize: 11, fontWeight: 700, letterSpacing: "0.04em" }}>
                                  ✓ Verified Buyer
                                </span>
                              )}
                            </div>
                            {/* Reviewer ranking badges */}
                            {badges.filter((b) => b !== "verified_buyer").length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {badges.filter((b) => b !== "verified_buyer").map((badgeId) => {
                                  const meta = BADGE_META[badgeId];
                                  if (!meta) return null;
                                  return (
                                    <span
                                      key={badgeId}
                                      style={{ background: meta.bg, color: meta.color, borderRadius: 999, padding: "1px 9px", fontSize: 10, fontWeight: 700, letterSpacing: "0.03em" }}
                                    >
                                      {meta.label}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <p className="mt-0.5 text-xs text-slate-400">{formatDate(review.createdAt)}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <Stars value={review.rating} size="text-sm" />
                          {/* Sentiment pill */}
                          <span style={{ background: sentimentMeta.bg, color: sentimentMeta.color, borderRadius: 999, padding: "2px 10px", fontSize: 10, fontWeight: 700, letterSpacing: "0.04em" }}>
                            {sentimentMeta.label}
                          </span>
                        </div>
                      </div>

                      {/* Review body */}
                      <p className="mt-4 text-sm leading-7 text-slate-700">{review.reviewText}</p>

                      {/* Admin response */}
                      {adminResponseText ? (
                        <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">SWAG Response</span>
                            {adminResponseDate && (
                              <span className="text-xs text-indigo-500">{formatDate(adminResponseDate)}</span>
                            )}
                          </div>
                          <p className="mt-2 text-sm leading-7 text-indigo-900">{adminResponseText}</p>
                        </div>
                      ) : null}

                      {/* Footer: helpful vote + owner actions */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        {/* Helpful vote */}
                        <button
                          onClick={async () => {
                            if (!user) { alert("Please login to vote."); return; }
                            if (isOwner) return;
                            try {
                              await toggleHelpfulVote(review._id, user._id);
                              const msg = review.hasVotedHelpful ? "Vote removed" : "Marked as helpful";
                              setHelpfulToast(msg);
                              setTimeout(() => setHelpfulToast(""), 2200);
                            } catch (err) {
                              alert(err.message || "Could not update vote");
                            }
                          }}
                          disabled={isOwner}
                          title={isOwner ? "You cannot vote on your own review" : review.hasVotedHelpful ? "Click to remove your helpful vote" : "Mark as helpful"}
                          style={{
                            display: "inline-flex", alignItems: "center", gap: 7,
                            border: review.hasVotedHelpful ? "1px solid #0B1F3A" : "1px solid #e2e8f0",
                            borderRadius: 10, padding: "7px 14px",
                            background: review.hasVotedHelpful ? "#0B1F3A" : "#fff",
                            color: review.hasVotedHelpful ? "#fff" : "#64748b",
                            fontSize: 12, fontWeight: 600, cursor: isOwner ? "default" : "pointer",
                            transition: "all 0.18s", opacity: isOwner ? 0.4 : 1,
                          }}
                        >
                          <FiThumbsUp size={13} />
                          Helpful
                          <span style={{ fontWeight: 700, fontSize: 12 }}>({review.helpfulVotesCount || 0})</span>
                        </button>

                        {/* Owner: edit / delete */}
                        {isOwner && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => handleEditReview(review)}
                              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              Edit Review
                            </button>
                            <button
                              onClick={() => handleDeleteReview(review._id)}
                              disabled={deletingReviewId === review._id}
                              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {deletingReviewId === review._id ? "Deleting..." : "Delete Review"}
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No reviews yet. Be the first to review this product.
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {showSizeGuide ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm"
          onClick={() => setShowSizeGuide(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-[2rem] bg-white shadow-[0_30px_80px_rgba(15,23,42,0.35)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Fit Guide</p>
                <h3 className="mt-1 text-2xl font-black text-slate-950">Size Guide</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                className="rounded-full border border-slate-200 p-3 text-slate-500 transition hover:bg-slate-50 hover:text-slate-950"
              >
                <FiX className="text-lg" />
              </button>
            </div>
            <div className="grid gap-6 px-6 py-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-2xl font-black tracking-tight text-slate-950">Size Chart</h4>
                  <span className="inline-flex items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
                    Size in Inches
                  </span>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-center text-sm">
                      <thead className="bg-slate-50 text-slate-700">
                        <tr>
                          <th className="px-4 py-3 font-bold uppercase tracking-[0.16em]">Size</th>
                          <th className="px-4 py-3 font-bold uppercase tracking-[0.16em]">Length</th>
                          <th className="px-4 py-3 font-bold uppercase tracking-[0.16em]">Width</th>
                        </tr>
                      </thead>
                      <tbody>
                        {SIZE_CHART_ROWS.map((row) => (
                          <tr key={row.size} className="border-t border-slate-200">
                            <td className="px-4 py-3 font-semibold text-slate-900">{row.size}</td>
                            <td className="px-4 py-3 text-slate-700">{row.length}</td>
                            <td className="px-4 py-3 text-slate-700">{row.width}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="rounded-2xl bg-slate-50 p-4 sm:p-5">
                  <p className="text-sm font-semibold text-slate-900">How to measure</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                    <li>Measure your chest at the fullest point.</li>
                    <li>Keep the tape snug, not tight.</li>
                    <li>Choose the size that gives a little breathing room.</li>
                  </ul>
                </div>
                <div className="rounded-2xl bg-slate-950 p-4 sm:p-5 text-white">
                  <p className="text-sm font-semibold">Need help choosing?</p>
                  <p className="mt-2 text-sm text-slate-300">Use the fit notes in the chart and the product images to compare silhouette, sleeve length, and roominess.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
