// src/pages/Collection.js
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiSliders, FiX, FiChevronDown } from "react-icons/fi";
import "./Collection.css";

function Collection() {
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedGender, setSelectedGender] = useState("All");
  const [selectedProductCategory, setSelectedProductCategory] = useState("All");
  const [sortBy, setSortBy] = useState("default");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState([]);
  const [highlightedProductIds, setHighlightedProductIds] = useState([]);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ITEMS_PER_PAGE = 20;

  const categories = ["All", "Men", "Girls", "Sportswear", "Accessories"];
  const genderOptions = ["All", "Male", "Female", "Unisex"];
  const productCategoryOptions = [
    "All", "Shirt", "T-shirt", "Dress", "Jacket", "Pants",
    "Shorts", "Skirt", "Hoodie", "Sweater", "Accessories",
    "Activewear", "Casual", "Formal", "Others",
  ];
  const sortOptions = [
    { value: "default", label: "Featured" },
    { value: "price-asc", label: "Price: Low → High" },
    { value: "price-desc", label: "Price: High → Low" },
    { value: "name-asc", label: "Name: A → Z" },
  ];

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axios.get("http://localhost:5001/api/clothes", {
          timeout: 10000,
          params: { limit: ITEMS_PER_PAGE, page: currentPage },
        });

        let productList = [];
        if (res.data.data && Array.isArray(res.data.data)) {
          productList = res.data.data;
          if (res.data.pagination) setTotalPages(res.data.pagination.pages);
        } else if (Array.isArray(res.data)) {
          productList = res.data;
        }

        if (currentPage === 1) {
          setProducts(productList);
        } else {
          setProducts((prev) => [...prev, ...productList]);
        }

        if (productList.length === 0 && currentPage === 1) {
          setError("No products found in database");
        }
      } catch (err) {
        if (currentPage === 1) {
          setError(err.message || "Failed to load products");
          if (retryCount < 3) {
            setTimeout(() => setRetryCount(retryCount + 1), 3000);
          }
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    };
    fetchProducts();
  }, [retryCount, currentPage]);

  // Highlight products from order
  useEffect(() => {
    const productsParam = searchParams.get("products");
    const orderNum = searchParams.get("orderNum");

    console.log('Collection - Products param:', productsParam);
    console.log('Collection - Order num:', orderNum);

    if (productsParam) {
      const productIds = productsParam.split(',').filter(id => id.trim() !== '');
      console.log('Collection - Parsed product IDs:', productIds);
      setHighlightedProductIds(productIds);

      // Clear after 5 seconds
      const timer = setTimeout(() => {
        setHighlightedProductIds([]);
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const getCategory = (name) => {
    const lower = name.toLowerCase();
    if (lower.includes("men")) return "Men";
    if (lower.includes("girl")) return "Girls";
    if (lower.includes("sport")) return "Sportswear";
    if (lower.includes("accessory") || lower.includes("accessories")) return "Accessories";
    return "Others";
  };

  const filteredProducts = products
    .filter((item) => {
      const legacyCategoryMatch =
        selectedCategory === "All" || getCategory(item.name) === selectedCategory;
      const genderMatch =
        selectedGender === "All" ||
        (item.genders && item.genders.includes(selectedGender));
      const productCategoryMatch =
        selectedProductCategory === "All" ||
        (item.categories && item.categories.includes(selectedProductCategory));
      return legacyCategoryMatch && genderMatch && productCategoryMatch;
    })
    .sort((a, b) => {
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      return 0;
    });

  const hasActiveFilter =
    selectedCategory !== "All" ||
    selectedGender !== "All" ||
    selectedProductCategory !== "All";

  const clearFilters = () => {
    setSelectedCategory("All");
    setSelectedGender("All");
    setSelectedProductCategory("All");
  };

  const toggleGroup = (group) => {
    setExpandedGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  };

  return (
    <div className="collection-page">

      {/* ── Page title bar ── */}
      <div className="collection-topbar">
        <div className="collection-topbar__left">
          <h2>Collection</h2>
          <span className="collection-topbar__count">
            {filteredProducts.length} items
          </span>
        </div>
        <button
          className={`col-filter-toggle ${sidebarOpen ? "active" : ""}`}
          onClick={() => setSidebarOpen((p) => !p)}
          aria-label="Toggle filters"
        >
          {sidebarOpen ? <FiX /> : <FiSliders />}
          <span>{sidebarOpen ? "Close" : "Filters"}</span>
        </button>
      </div>

      {/* ── Status messages ── */}
      {loading && <div className="col-status">Loading products…</div>}
      {error && (
        <div className="col-error">
          <p>{error}</p>
          {retryCount < 3 && <p>Retrying… ({retryCount}/3)</p>}
          {retryCount >= 3 && (
            <button onClick={() => setRetryCount(retryCount + 1)}>Retry</button>
          )}
        </div>
      )}
      {!loading && products.length === 0 && !error && (
        <div className="col-status">No products available at the moment.</div>
      )}

      {/* ── Main layout: sidebar + grid ── */}
      {!loading && products.length > 0 && (
        <div className="collection-layout">

          {/* LEFT SIDEBAR */}
          <aside className={`col-sidebar ${sidebarOpen ? "col-sidebar--open" : ""}`}>
            <div className="col-sidebar__header">
              <span>Filters</span>
              {hasActiveFilter && (
                <button className="col-clear-btn" onClick={clearFilters}>
                  Clear all
                </button>
              )}
            </div>

            {/* Category */}
            <div className="col-filter-group">
              <button
                className="col-filter-header"
                onClick={() => toggleGroup('category')}
              >
                Category
                <FiChevronDown className={`col-filter-chevron ${expandedGroups.includes('category') ? 'expanded' : ''}`} />
              </button>
              <div className={`col-filter-content ${expandedGroups.includes('category') ? 'expanded' : ''}`}>
                <ul className="col-filter-list">
                  {categories.map((cat) => (
                    <li key={cat}>
                      <button
                        className={`col-filter-item ${selectedCategory === cat ? "active" : ""}`}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        {cat}
                        {selectedCategory === cat && <span className="col-filter-dot" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Gender */}
            <div className="col-filter-group">
              <button
                className="col-filter-header"
                onClick={() => toggleGroup('gender')}
              >
                Gender
                <FiChevronDown className={`col-filter-chevron ${expandedGroups.includes('gender') ? 'expanded' : ''}`} />
              </button>
              <div className={`col-filter-content ${expandedGroups.includes('gender') ? 'expanded' : ''}`}>
                <ul className="col-filter-list">
                  {genderOptions.map((g) => (
                    <li key={g}>
                      <button
                        className={`col-filter-item ${selectedGender === g ? "active" : ""}`}
                        onClick={() => setSelectedGender(g)}
                      >
                        {g}
                        {selectedGender === g && <span className="col-filter-dot" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Product Type */}
            <div className="col-filter-group">
              <button
                className="col-filter-header"
                onClick={() => toggleGroup('productType')}
              >
                Product Type
                <FiChevronDown className={`col-filter-chevron ${expandedGroups.includes('productType') ? 'expanded' : ''}`} />
              </button>
              <div className={`col-filter-content ${expandedGroups.includes('productType') ? 'expanded' : ''}`}>
                <ul className="col-filter-list">
                  {productCategoryOptions.map((cat) => (
                    <li key={cat}>
                      <button
                        className={`col-filter-item ${selectedProductCategory === cat ? "active" : ""}`}
                        onClick={() => setSelectedProductCategory(cat)}
                      >
                        {cat}
                        {selectedProductCategory === cat && <span className="col-filter-dot" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </aside>

          {/* RIGHT CONTENT AREA */}
          <div className="col-main">

            {/* Sort bar */}
            <div className="col-sortbar">
              <p className="col-sortbar__info">
                Showing <strong>{filteredProducts.length}</strong> results
              </p>
              <div className="col-sortbar__right">
                <label htmlFor="col-sort-select" className="col-sort-label">Sort by:</label>
                <select
                  id="col-sort-select"
                  className="col-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  {sortOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Product Grid */}
            <div className="col-product-grid">
              {filteredProducts.map((product) => {
                const isHighlighted = highlightedProductIds.includes(String(product._id));
                if (isHighlighted) {
                  console.log('Highlighting product:', product.name, 'ID:', product._id);
                }
                return (
                  <div
                    className={`col-product-card ${isHighlighted ? 'col-product-card--highlight' : ''}`}
                    key={product._id}
                    onClick={() => navigate(`/order/${product._id}`)}
                  >
                    {/* Image */}
                    <div className="col-card__image-wrap">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="col-card__image"
                      />
                      {/* Badges */}
                      {(product.featured || product.isFeatured ||
                        product.bestSeller || product.isBestSeller) && (
                          <div className="col-card__badges">
                            {(product.featured || product.isFeatured) && (
                              <span className="product-badge product-badge--featured">
                                Featured
                              </span>
                            )}
                            {(product.bestSeller || product.isBestSeller) && (
                              <span className="product-badge product-badge--best-seller">
                                Best Seller
                              </span>
                            )}
                          </div>
                        )}
                      {/* Quick action overlay */}
                      <div className="col-card__overlay">
                        <button
                          className="col-card__quick-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/order/${product._id}`);
                          }}
                        >
                          Order Now
                        </button>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="col-card__info">
                      <h3 className="col-card__name">{product.name}</h3>
                      <div className="col-card__meta">
                        <span className="col-card__price">Rs. {product.price}</span>
                        {Array.isArray(product.sizes) && product.sizes.length > 0 && (
                          <span className="col-card__sizes">
                            {product.sizes.slice(0, 4).join(" · ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Load more */}
            {currentPage < totalPages && (
              <div className="col-load-more">
                <button
                  className="col-load-more-btn"
                  onClick={() => setCurrentPage((p) => p + 1)}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Loading…" : `Load More (${currentPage} / ${totalPages})`}
                </button>
              </div>
            )}
            {currentPage >= totalPages && products.length > 0 && (
              <div className="col-load-more">
                <p className="col-all-loaded">✓ All products loaded</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Collection;
