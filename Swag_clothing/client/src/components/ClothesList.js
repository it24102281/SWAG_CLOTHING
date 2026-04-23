// src/components/ClothesList.js
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./ClothesList.css";

/* ── Per-card description with See more / See less ── */
function ProductDescription({ text }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return null;

  // Only show toggle when description is long enough to exceed 2 lines
  const isLong = text.length > 90;

  return (
    <>
      <p
        className={`product__desc${isLong && !expanded ? " product__desc--clamped" : ""}`}
      >
        {text}
      </p>
      {isLong && (
        <button
          className="product__see-more"
          onClick={(e) => {
            e.stopPropagation(); // prevent triggering Buy Now
            setExpanded((prev) => !prev);
          }}
        >
          {expanded ? "See less ▲" : "See more ▼"}
        </button>
      )}
    </>
  );
}

/* ── Main component ── */
function ClothesList({ limit = 12, filterType = "clothes" }) {
  const [items, setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);
  const navigate            = useNavigate();
  const { user }            = useAuth();

  useEffect(() => {
    const fetchClothes = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axios.get("http://localhost:5001/api/clothes", {
          timeout: 8000,
          params: { page: 1, limit: 30 },
        });

        const clothes = Array.isArray(res.data)
          ? res.data
          : res.data.data || [];

        if (!clothes || clothes.length === 0) {
          setError("No products available");
          return;
        }

        const sorted = [...clothes].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );

        const filtered =
          filterType === "accessories"
            ? sorted.filter((item) =>
                item.name.toLowerCase().includes("accessories")
              )
            : sorted.filter(
                (item) => !item.name.toLowerCase().includes("accessories")
              );

        setItems(limit ? filtered.slice(0, limit) : filtered);
      } catch (err) {
        console.error("❌ Failed to fetch clothes:", err.response?.data || err.message);
        setError(err.message || "Failed to load products");
        setItems([]);
      } finally {
        setLoading(false);
      }
    };

    fetchClothes();
  }, [limit, filterType]);

  const handleBuyNow = (id) => {
    if (!user) {
      alert("Please login to place an order");
      navigate("/auth");
    } else {
      navigate(`/order/${id}`);
    }
  };

  return (
    <div className="clothes-list-container">
      {/* Section headings */}
      {filterType === "clothes" && (
        <h2 className="clothes-title">Latest Collection</h2>
      )}
      {filterType === "accessories" && (
        <h2 className="clothes-title">Explore Accessories</h2>
      )}

      {/* Loading */}
      {loading && (
        <div className="loading-state">
          <p>⏳ Loading products...</p>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="error-state">
          <p>❌ {error}</p>
          <p style={{ fontSize: "13px", color: "#888", marginTop: "8px" }}>
            Make sure your backend server is running on http://localhost:5001
          </p>
        </div>
      )}

      {/* Empty */}
      {!loading && !error && items.length === 0 && (
        <div className="empty-state">
          <p>📦 No {filterType} available yet</p>
        </div>
      )}

      {/* Products grid */}
      {!loading && items.length > 0 && (
        <div className="clothes-grid">
          {items.map((cloth) => (
            <div
              key={cloth._id}
              className="product"
              onClick={() => handleBuyNow(cloth._id)}
            >
              {/* ── Image wrap with overlay ── */}
              <div className="product__image-wrap">
                <img
                  src={cloth.image}
                  alt={cloth.name}
                  className="product__image"
                />
                {/* Hover overlay with CTA */}
                <div className="product__overlay">
                  <button
                    className="btn product__btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleBuyNow(cloth._id);
                    }}
                  >
                    Buy Now
                  </button>
                </div>
              </div>

              {/* ── Info strip below image ── */}
              <div className="product__info">
                <span className="product__category">
                  {cloth.sizes && cloth.sizes.length > 0
                    ? cloth.sizes.slice(0, 5).join(" · ")
                    : "One Size"}
                </span>
                <h3 className="product__title">{cloth.name}</h3>
                <div className="product__price">
                  Rs.&nbsp;{cloth.price.toFixed(0)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ClothesList;
