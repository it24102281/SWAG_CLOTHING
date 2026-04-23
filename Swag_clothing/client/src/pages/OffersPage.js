import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiCheck,
  FiChevronDown,
  FiClock,
  FiFilter,
  FiRefreshCw,
  FiTag,
} from "react-icons/fi";
import { axiosInstance as axios } from "../context/AuthContext";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const colorTokenToCss = (value) => {
  const token = String(value || "").trim().toLowerCase();
  const map = {
    black: "#111111",
    white: "#f8f8f8",
    red: "#c1121f",
    blue: "#1d4ed8",
    navy: "#1e293b",
    green: "#15803d",
    olive: "#556b2f",
    yellow: "#facc15",
    pink: "#ec4899",
    purple: "#7e22ce",
    brown: "#7c4a2c",
    beige: "#d6c7a1",
    gray: "#94a3b8",
    grey: "#94a3b8",
    orange: "#ea580c",
  };
  return map[token] || "#cbd5e1";
};

const priceBands = [
  { key: "all", label: "All Prices", min: 0, max: Number.POSITIVE_INFINITY },
  { key: "0-999", label: "Under Rs.1000", min: 0, max: 999 },
  { key: "1000-2499", label: "Rs.1000 - Rs.2499", min: 1000, max: 2499 },
  { key: "2500-4999", label: "Rs.2500 - Rs.4999", min: 2500, max: 4999 },
  { key: "5000-plus", label: "Rs.5000 and above", min: 5000, max: Number.POSITIVE_INFINITY },
];

const defaultFilterGroups = {
  availability: true,
  price: true,
  size: false,
  color: false,
  gender: false,
  fit: false,
  features: false,
};

const initialFilters = {
  inStockOnly: false,
  priceBand: "all",
  size: "all",
  color: "all",
  gender: "all",
  fit: "all",
  feature: "all",
};

function SkeletonCard() {
  return (
    <div className="group flex flex-col mb-4">
      <div className="aspect-[3/4] w-full animate-pulse bg-slate-200 mb-3" />
      <div className="flex gap-1.5 mb-2 h-4 px-0.5">
        <div className="h-3 w-3 animate-pulse rounded-full bg-slate-200" />
        <div className="h-3 w-3 animate-pulse rounded-full bg-slate-200" />
      </div>
      <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200 mb-1.5 px-0.5" />
      <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 mb-2 px-0.5" />
      <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 px-0.5 mt-0.5" />
    </div>
  );
}

function FilterSection({ title, open, onToggle, children }) {
  return (
    <section style={{
      borderBottom: "1px solid #f0f0f0",
      paddingBottom: open ? "14px" : "0",
      marginBottom: "0"
    }}>
      <button
        type="button"
        onClick={onToggle}
        style={{
          display: "flex",
          width: "100%",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "13px 0",
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        <span style={{
          fontSize: "11px",
          fontWeight: "700",
          letterSpacing: "1.2px",
          textTransform: "uppercase",
          color: "#0B1F3A",
          fontFamily: "'Inter', sans-serif",
        }}>
          {title}
        </span>
        <FiChevronDown
          style={{
            width: "14px",
            height: "14px",
            color: "#9ca3af",
            transition: "transform 0.25s ease",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            flexShrink: 0,
          }}
        />
      </button>
      <div style={{
        overflow: "hidden",
        maxHeight: open ? "600px" : "0",
        opacity: open ? 1 : 0,
        transition: "max-height 0.3s ease, opacity 0.25s ease",
      }}>
        <div style={{ paddingBottom: "4px" }}>{children}</div>
      </div>
    </section>
  );
}

export default function OffersPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [globalOffers, setGlobalOffers] = useState([]);
  const [productOffers, setProductOffers] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [sortBy, setSortBy] = useState("featured");
  const [openSections, setOpenSections] = useState(defaultFilterGroups);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const fetchOffers = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get("/offers/public");
      const payload = response?.data || {};
      const globals = Array.isArray(payload.globalOffers)
        ? payload.globalOffers
        : Array.isArray(payload.data?.globalOffers)
          ? payload.data.globalOffers
          : [];
      const products = Array.isArray(payload.productOffers)
        ? payload.productOffers
        : Array.isArray(payload.data?.productOffers)
          ? payload.data.productOffers
          : [];

      setGlobalOffers(globals);
      setProductOffers(products);
    } catch (fetchError) {
      console.error("Failed to fetch offers", fetchError);
      setError("Unable to load offers right now. Please try again.");
      setGlobalOffers([]);
      setProductOffers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const productCards = useMemo(() => {
    const flattened = productOffers.flatMap((offer) => {
      const offerDiscountType = String(offer.discountType || "PERCENTAGE").toUpperCase();
      const offerDiscountValue = Number(offer.discountValue || 0);
      const linkedProducts = Array.isArray(offer.linkedProducts) ? offer.linkedProducts : [];

      return linkedProducts.map((product) => {
        const colors = Array.isArray(product.colors)
          ? product.colors
          : product.color
            ? [product.color]
            : [];

        return {
          offerId: offer._id,
          offerName: offer.name,
          discountType: offerDiscountType,
          discountValue: offerDiscountValue,
          endDate: offer.endDate,
          productId: product._id,
          productName: product.name,
          productImage: product.image || "https://via.placeholder.com/900x1100?text=SWAG",
          category: product.category || "Collection",
          originalPrice: Number(product.originalPrice || 0),
          discountedPrice: Number(product.discountedPrice || 0),
          stock: Number(product.stock || 0),
          size: product.size || "",
          colors,
          gender: product.gender || "",
          fit: product.fit || "",
          features: Array.isArray(product.features) ? product.features : [],
          createdAt: offer.createdAt || offer.updatedAt || offer.startDate || null,
        };
      });
    });

    return Array.from(
      new Map(
        flattened.map((item) => [`${String(item.offerId)}-${String(item.productId)}`, item])
      ).values()
    );
  }, [productOffers]);

  const filterOptions = useMemo(() => {
    const getSet = (selector) =>
      Array.from(new Set(productCards.map(selector).filter(Boolean).map((value) => String(value).trim())));

    const colors = Array.from(new Set(productCards.flatMap((item) => item.colors).filter(Boolean).map((value) => String(value).trim())));

    return {
      sizes: getSet((item) => item.size),
      colors,
      genders: getSet((item) => item.gender),
      fits: getSet((item) => item.fit),
      features: Array.from(new Set(productCards.flatMap((item) => item.features).filter(Boolean).map((value) => String(value).trim()))),
    };
  }, [productCards]);

  const filteredProducts = useMemo(() => {
    let list = [...productCards];

    if (filters.inStockOnly) {
      list = list.filter((item) => item.stock > 0);
    }

    const band = priceBands.find((entry) => entry.key === filters.priceBand) || priceBands[0];
    list = list.filter((item) => item.discountedPrice >= band.min && item.discountedPrice <= band.max);

    if (filters.size !== "all") list = list.filter((item) => String(item.size).toLowerCase() === filters.size.toLowerCase());
    if (filters.color !== "all") list = list.filter((item) => item.colors.some((color) => String(color).toLowerCase() === filters.color.toLowerCase()));
    if (filters.gender !== "all") list = list.filter((item) => String(item.gender).toLowerCase() === filters.gender.toLowerCase());
    if (filters.fit !== "all") list = list.filter((item) => String(item.fit).toLowerCase() === filters.fit.toLowerCase());
    if (filters.feature !== "all") list = list.filter((item) => item.features.some((feature) => String(feature).toLowerCase() === filters.feature.toLowerCase()));

    if (sortBy === "price-low") {
      list.sort((a, b) => a.discountedPrice - b.discountedPrice);
    } else if (sortBy === "price-high") {
      list.sort((a, b) => b.discountedPrice - a.discountedPrice);
    } else if (sortBy === "discount-high") {
      list.sort((a, b) => {
        const aDiff = a.originalPrice - a.discountedPrice;
        const bDiff = b.originalPrice - b.discountedPrice;
        return bDiff - aDiff;
      });
    } else if (sortBy === "newest") {
      list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
    }

    return list;
  }, [filters, productCards, sortBy]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hasAnyOffers = globalOffers.length > 0 || filteredProducts.length > 0;

  return (
    <div className="min-h-[calc(100vh-96px)] bg-white px-5 py-8 sm:px-8 lg:px-12 xl:px-14">
      <div className="mx-auto max-w-[1600px]">
        <header className="border-b border-slate-200 pb-8">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
            <FiTag /> Last Chance
          </p>
          <h1 className="mt-3 text-5xl font-semibold italic leading-none tracking-[0.03em] text-slate-950">Special Offers</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">A curated edit of discounted styles from the current collection.</p>
        </header>

        <section className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {globalOffers.map((offer) => {
            const offerType = String(offer.offerType || "").toUpperCase();
            const discountType = String(offer.discountType || "PERCENTAGE").toUpperCase();
            let title = `${Number(offer.discountValue || 0)}% OFF sitewide`;

            if (offerType === "THRESHOLD") {
              title = discountType === "FLAT"
                ? `Spend ${formatCurrency(offer.thresholdAmount)} and get ${formatCurrency(offer.discountValue)} OFF`
                : `Spend ${formatCurrency(offer.thresholdAmount)} and get ${Number(offer.discountValue || 0)}% OFF`;
            } else if (offerType === "BUY_X_GET_Y") {
              title = `Buy ${Number(offer.buyXQuantity || 0)} Get ${Number(offer.getYQuantity || 0)} Free`;
            } else if (offerType === "ALL" && discountType === "FLAT") {
              title = `${formatCurrency(offer.discountValue)} OFF on all items`;
            }

            return (
              <article key={offer._id} className="border border-slate-200/80 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-600">Promotion</p>
                <h2 className="mt-2 text-base font-bold text-slate-950">{title}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{offer.description || "Promotion available for a limited period."}</p>
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                  <FiClock /> Ends {offer.endDate ? new Date(offer.endDate).toLocaleDateString() : "Soon"}
                </p>
              </article>
            );
          })}
        </section>

        <div className="mt-8 lg:hidden">
          <button
            type="button"
            onClick={() => setShowMobileFilters((prev) => !prev)}
            className="inline-flex items-center gap-2 border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <FiFilter /> {showMobileFilters ? "Hide Filters" : "Show Filters"}
          </button>
        </div>

        <div className="mt-4 grid gap-10 lg:mt-8 lg:grid-cols-[260px_1fr] xl:gap-12">
          <aside className={`${showMobileFilters ? "block" : "hidden"} lg:block`}>
            <div style={{ paddingRight: "24px" }}>
            {/* Filter Header */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "6px",
              paddingBottom: "14px",
              borderBottom: "2px solid #0B1F3A",
            }}>
              <h3 style={{
                fontSize: "11px",
                fontWeight: "800",
                letterSpacing: "1.6px",
                textTransform: "uppercase",
                color: "#0B1F3A",
                margin: 0,
                fontFamily: "'Inter', sans-serif",
              }}>
                Filters
              </h3>
              <button
                type="button"
                onClick={() => setFilters(initialFilters)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "11px",
                  fontWeight: "600",
                  color: "#34efdf",
                  cursor: "pointer",
                  textDecoration: "underline",
                  textUnderlineOffset: "2px",
                  padding: 0,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                Clear all
              </button>
            </div>

            {/* Availability Filter */}
            <FilterSection title="Availability" open={openSections.availability} onToggle={() => toggleSection("availability")}>
              <label style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                padding: "5px 0",
                fontSize: "13px",
                color: "#374151",
                fontFamily: "'Inter', sans-serif",
                fontWeight: filters.inStockOnly ? "600" : "400",
              }}>
                <span>In stock only</span>
                <span style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "17px",
                  height: "17px",
                  borderRadius: "4px",
                  border: filters.inStockOnly ? "1.5px solid #0B1F3A" : "1.5px solid #d1d5db",
                  background: filters.inStockOnly ? "#0B1F3A" : "#ffffff",
                  flexShrink: 0,
                  transition: "all 0.18s ease",
                }}>
                  <FiCheck style={{ width: "10px", height: "10px", color: filters.inStockOnly ? "#ffffff" : "transparent" }} />
                </span>
                <input
                  type="checkbox"
                  checked={filters.inStockOnly}
                  onChange={(event) => setFilters((prev) => ({ ...prev, inStockOnly: event.target.checked }))}
                  style={{ position: "absolute", opacity: 0, width: 0, height: 0 }}
                />
              </label>
            </FilterSection>

            {/* Price Filter */}
            <FilterSection title="Price Range" open={openSections.price} onToggle={() => toggleSection("price")}>
              <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                {priceBands.map((band) => (
                  <button
                    key={band.key}
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, priceBand: band.key }))}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      width: "100%",
                      background: "none",
                      border: "none",
                      padding: "6px 0",
                      textAlign: "left",
                      fontSize: "13px",
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: filters.priceBand === band.key ? "600" : "400",
                      color: filters.priceBand === band.key ? "#0B1F3A" : "#6b7280",
                      cursor: "pointer",
                      transition: "color 0.15s ease",
                    }}
                  >
                    <span style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "50%",
                      background: filters.priceBand === band.key ? "#34efdf" : "transparent",
                      flexShrink: 0,
                      border: filters.priceBand === band.key ? "none" : "1.5px solid #d1d5db",
                      transition: "all 0.15s ease",
                    }} />
                    {band.label}
                  </button>
                ))}
              </div>
            </FilterSection>

            {/* Size Filter */}
            {filterOptions.sizes.length > 0 && (
              <FilterSection title="Size" open={openSections.size} onToggle={() => toggleSection("size")}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                  {["all", ...filterOptions.sizes].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, size }))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: "6px 0",
                        textAlign: "left",
                        fontSize: "13px",
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: filters.size === size ? "600" : "400",
                        color: filters.size === size ? "#0B1F3A" : "#6b7280",
                        cursor: "pointer",
                        transition: "color 0.15s ease",
                      }}
                    >
                      <span style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: filters.size === size ? "#34efdf" : "transparent",
                        flexShrink: 0,
                        border: filters.size === size ? "none" : "1.5px solid #d1d5db",
                        transition: "all 0.15s ease",
                      }} />
                      {size === "all" ? "All Sizes" : size}
                    </button>
                  ))}
                </div>
              </FilterSection>
            )}

            {/* Color Filter */}
            {filterOptions.colors.length > 0 && (
              <FilterSection title="Color" open={openSections.color} onToggle={() => toggleSection("color")}>
                <div style={{ marginBottom: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, color: "all" }))}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      width: "100%",
                      background: "none",
                      border: "none",
                      padding: "6px 0",
                      textAlign: "left",
                      fontSize: "13px",
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: filters.color === "all" ? "600" : "400",
                      color: filters.color === "all" ? "#0B1F3A" : "#6b7280",
                      cursor: "pointer",
                    }}
                  >
                    <span style={{
                      width: "6px", height: "6px", borderRadius: "50%",
                      background: filters.color === "all" ? "#34efdf" : "transparent",
                      flexShrink: 0,
                      border: filters.color === "all" ? "none" : "1.5px solid #d1d5db",
                    }} />
                    All Colors
                  </button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", paddingBottom: "4px" }}>
                  {filterOptions.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, color }))}
                      title={color}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        backgroundColor: colorTokenToCss(color),
                        border: filters.color === color ? "2px solid #0B1F3A" : "1.5px solid #d1d5db",
                        boxShadow: filters.color === color ? "0 0 0 2px #34efdf" : "none",
                        cursor: "pointer",
                        padding: 0,
                        position: "relative",
                        transition: "all 0.18s ease",
                        transform: filters.color === color ? "scale(1.15)" : "scale(1)",
                      }}
                    >
                      {filters.color === color && (
                        <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          <FiCheck style={{ width: "12px", height: "12px", color: "#ffffff" }} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </FilterSection>
            )}

            {/* Gender Filter */}
            {filterOptions.genders.length > 0 && (
              <FilterSection title="Gender" open={openSections.gender} onToggle={() => toggleSection("gender")}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                  {["all", ...filterOptions.genders].map((gender) => (
                    <button
                      key={gender}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, gender }))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: "6px 0",
                        textAlign: "left",
                        fontSize: "13px",
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: filters.gender === gender ? "600" : "400",
                        color: filters.gender === gender ? "#0B1F3A" : "#6b7280",
                        cursor: "pointer",
                        transition: "color 0.15s ease",
                      }}
                    >
                      <span style={{
                        width: "6px", height: "6px", borderRadius: "50%",
                        background: filters.gender === gender ? "#34efdf" : "transparent",
                        flexShrink: 0,
                        border: filters.gender === gender ? "none" : "1.5px solid #d1d5db",
                        transition: "all 0.15s ease",
                      }} />
                      {gender === "all" ? "All" : gender}
                    </button>
                  ))}
                </div>
              </FilterSection>
            )}

            {/* Fit Filter */}
            {filterOptions.fits.length > 0 && (
              <FilterSection title="Fit" open={openSections.fit} onToggle={() => toggleSection("fit")}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                  {["all", ...filterOptions.fits].map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, fit }))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: "6px 0",
                        textAlign: "left",
                        fontSize: "13px",
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: filters.fit === fit ? "600" : "400",
                        color: filters.fit === fit ? "#0B1F3A" : "#6b7280",
                        cursor: "pointer",
                        transition: "color 0.15s ease",
                      }}
                    >
                      <span style={{
                        width: "6px", height: "6px", borderRadius: "50%",
                        background: filters.fit === fit ? "#34efdf" : "transparent",
                        flexShrink: 0,
                        border: filters.fit === fit ? "none" : "1.5px solid #d1d5db",
                        transition: "all 0.15s ease",
                      }} />
                      {fit === "all" ? "All" : fit}
                    </button>
                  ))}
                </div>
              </FilterSection>
            )}

            {/* Features Filter */}
            {filterOptions.features.length > 0 && (
              <FilterSection title="Features" open={openSections.feature} onToggle={() => toggleSection("feature")}>
                <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                  {["all", ...filterOptions.features].map((feature) => (
                    <button
                      key={feature}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, feature }))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        width: "100%",
                        background: "none",
                        border: "none",
                        padding: "6px 0",
                        textAlign: "left",
                        fontSize: "13px",
                        fontFamily: "'Inter', sans-serif",
                        fontWeight: filters.feature === feature ? "600" : "400",
                        color: filters.feature === feature ? "#0B1F3A" : "#6b7280",
                        cursor: "pointer",
                        transition: "color 0.15s ease",
                      }}
                    >
                      <span style={{
                        width: "6px", height: "6px", borderRadius: "50%",
                        background: filters.feature === feature ? "#34efdf" : "transparent",
                        flexShrink: 0,
                        border: filters.feature === feature ? "none" : "1.5px solid #d1d5db",
                        transition: "all 0.15s ease",
                      }} />
                      {feature === "all" ? "All" : feature}
                    </button>
                  ))}
                </div>
              </FilterSection>
            )}
            </div>
          </aside>

          <main>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
              marginBottom: "1.5rem",
              paddingBottom: "1rem",
              borderBottom: "1px solid #f0f0f0",
              flexWrap: "wrap",
            }}>
              <p style={{
                fontSize: "0.84rem",
                color: "#6b7280",
                margin: 0,
                fontFamily: "'Inter', sans-serif",
              }}>
                <strong style={{ color: "#0B1F3A", fontWeight: 700 }}>{filteredProducts.length}</strong>
                {" "}{filteredProducts.length === 1 ? "product" : "products"} on offer
              </p>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <label htmlFor="offer-sort" style={{ fontSize: "0.8rem", color: "#6b7280", fontFamily: "'Inter', sans-serif", whiteSpace: "nowrap" }}>Sort by:</label>
                <select
                  id="offer-sort"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  style={{
                    padding: "7px 12px",
                    border: "1.5px solid #e5e7eb",
                    borderRadius: "8px",
                    fontSize: "0.82rem",
                    fontFamily: "'Inter', sans-serif",
                    color: "#1f2937",
                    background: "#ffffff",
                    cursor: "pointer",
                    outline: "none",
                  }}
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="discount-high">Highest Discount</option>
                </select>
                <button
                  type="button"
                  onClick={fetchOffers}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 14px",
                    border: "1.5px solid #e5e7eb",
                    borderRadius: "8px",
                    background: "#ffffff",
                    fontSize: "0.82rem",
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 500,
                    color: "#374151",
                    cursor: "pointer",
                    transition: "background 0.18s ease",
                  }}
                >
                  <FiRefreshCw style={{ width: "13px", height: "13px" }} /> Refresh
                </button>
              </div>
            </div>

            {loading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
                {Array.from({ length: 9 }).map((_, idx) => <SkeletonCard key={idx} />)}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-700">{error}</div>
            ) : !hasAnyOffers ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                <h3 className="text-2xl font-black text-slate-950">No active offers right now</h3>
                <p className="mt-3 text-sm text-slate-600">Check back soon for new price drops and limited-time campaigns.</p>
              </div>
            ) : (
              <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 mb-20">
                {filteredProducts.map((item) => {
                  const discountLabel = item.discountType === "FLAT" ? `${formatCurrency(item.discountValue)} OFF` : `${Math.round(item.discountValue)}% OFF`;
                  return (
                    <article
                      key={`${item.offerId}-${item.productId}`}
                      className="group cursor-pointer bg-transparent transition duration-300 flex flex-col"
                      onClick={() => navigate(`/order/${item.productId}`)}
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-100 mb-3">
                        <img src={item.productImage} alt={item.productName} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.05]" />
                        <span className="absolute bottom-2.5 left-2.5 bg-rose-600 text-white text-[10.5px] font-bold uppercase tracking-[0.05em] px-2 py-0.5 backdrop-blur-sm shadow-sm">{discountLabel}</span>
                      </div>
                      
                      <div className="flex flex-col gap-0.5 px-0.5 pb-2">
                        {/* Swatches directly under image */}
                        {item.colors && item.colors.length > 0 && (
                          <div className="flex items-center gap-1.5 pb-1.5 h-4">
                            {item.colors.slice(0, 4).map((color) => (
                              <span
                                key={color}
                                title={color}
                                className="h-3 w-3 rounded-sm border border-slate-200"
                                style={{ backgroundColor: colorTokenToCss(color), boxShadow: "inset 0 1px 3px rgba(0,0,0,0.1)" }}
                              />
                            ))}
                          </div>
                        )}
                        
                        <h4 className="line-clamp-1 text-[13px] font-semibold leading-tight text-slate-900 uppercase tracking-wide">{item.productName}</h4>
                        <p className="text-[12px] text-slate-500 mb-1 leading-snug">{item.category}</p>

                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-sm font-bold text-rose-600">{formatCurrency(item.discountedPrice)}</span>
                          <span className="text-[11.5px] text-slate-400 line-through font-medium">{formatCurrency(item.originalPrice)}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
