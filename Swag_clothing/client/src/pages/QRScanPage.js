import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { FiPackage, FiShoppingCart, FiAlertCircle, FiCheck } from 'react-icons/fi';
import './QRScanPage.css';

function QRScanPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProductDetails = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const response = await axios.get(`http://localhost:5001/api/qr/product/${productId}`);
        
        if (response.data.success) {
          setProduct(response.data.data);
        } else {
          setError(response.data.message || 'Failed to load product');
        }
      } catch (err) {
        console.error('Error fetching product:', err);
        setError(err.response?.data?.message || 'Failed to load product details');
      } finally {
        setLoading(false);
      }
    };

    if (productId) {
      fetchProductDetails();
    }
  }, [productId]);

  if (loading) {
    return (
      <div className="qr-scan-page">
        <div className="scan-loader">
          <div className="spinner"></div>
          <p>Loading product details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="qr-scan-page">
        <div className="scan-error">
          <FiAlertCircle size={48} />
          <h2>Product Not Found</h2>
          <p>{error}</p>
          <small>Please try scanning a valid QR code</small>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="qr-scan-page">
        <div className="scan-error">
          <FiAlertCircle size={48} />
          <h2>No Product Data</h2>
          <p>Unable to retrieve product information</p>
        </div>
      </div>
    );
  }

  const statusColor = product.isAvailable ? '#10b981' : '#ef4444';
  const statusIcon = product.isAvailable ? <FiCheck /> : <FiAlertCircle />;

  return (
    <div className="qr-scan-page">
      <div className="scan-container">
        {/* Header */}
        <div className="scan-header">
          <h1>📊 Product Details</h1>
          <p className="scan-subtitle">Scanned from QR Code</p>
        </div>

        {/* Product Image */}
        <div className="scan-image-section">
          {product.image ? (
            <img src={product.image} alt={product.name} className="scan-product-image" />
          ) : (
            <div className="scan-image-placeholder">
              <FiPackage size={64} />
              <p>No Image Available</p>
            </div>
          )}
        </div>

        {/* Product Info Card */}
        <div className="scan-card">
          {/* Product Name */}
          <div className="scan-section">
            <h2 className="scan-product-name">{product.name}</h2>
            {product.category && (
              <span className="scan-category-badge">{product.category}</span>
            )}
          </div>

          {/* Price & Discount */}
          <div className="scan-price-section">
            <div className="scan-price">
              <span className="scan-label">Price</span>
              <span className="scan-value">Rs {product.price.toFixed(2)}</span>
            </div>
            {product.discount > 0 && (
              <div className="scan-discount">
                <span className="scan-label">Discount</span>
                <span className="scan-value discount">{product.discount}%</span>
              </div>
            )}
          </div>

          {/* Stock Status */}
          <div className="scan-status-section">
            <div className="scan-status" style={{ borderLeftColor: statusColor }}>
              <div className="status-icon" style={{ color: statusColor }}>
                {statusIcon}
              </div>
              <div className="status-info">
                <span className="scan-label">Stock Status</span>
                <span className="scan-value" style={{ color: statusColor }}>
                  {product.stockStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Stock Details */}
          <div className="scan-details">
            <div className="scan-detail-row">
              <span className="scan-label">Available Quantity</span>
              <span className="scan-value">{product.stock} units</span>
            </div>
            <div className="scan-detail-row">
              <span className="scan-label">Total Orders</span>
              <span className="scan-value">
                <FiShoppingCart size={18} style={{ marginRight: '6px' }} />
                {product.totalOrders}
              </span>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="scan-description-section">
              <span className="scan-label">Description</span>
              <p className="scan-description">{product.description}</p>
            </div>
          )}

          {/* Availability Badge */}
          <div className="scan-availability">
            {product.isAvailable ? (
              <div className="availability-badge available">
                <FiCheck size={20} />
                <span>Product Available</span>
              </div>
            ) : (
              <div className="availability-badge unavailable">
                <FiAlertCircle size={20} />
                <span>Out of Stock</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="scan-footer">
          <small>Product ID: {product.productId}</small>
          <small>Powered by SWAG Clothing</small>
        </div>
      </div>
    </div>
  );
}

export default QRScanPage;
