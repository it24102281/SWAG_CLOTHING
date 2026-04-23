import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import axios from "axios";
import "./Admin.css";
import {
  FiPlus, FiEdit, FiTrash2, FiTag, FiLogOut, FiHome, FiPackage,
  FiShoppingCart, FiDollarSign, FiStar, FiBell, FiSettings, FiUser
} from "react-icons/fi";
import { useNavigate, useLocation } from "react-router-dom";

const AdminOffers = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [offers, setOffers] = useState([]);
  const [clothes, setClothes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    offerType: "SPECIFIC_ITEM",
    discountType: "PERCENTAGE",
    discountValue: "",
    promoCode: "",
    expiryDate: "",
    isActive: true,
    buyQuantity: "",
    getQuantity: "",
    minimumAmount: "",
  });

  useEffect(() => {
    if (!user) navigate("/auth");
    fetchOffers();
    fetchClothes();
  }, [user, navigate]);

  const fetchOffers = async () => {
    try {
      const response = await axios.get("http://localhost:5001/api/offers");
      setOffers(response.data);
    } catch (error) {
      console.error("Error fetching offers:", error);
    }
  };

  const fetchClothes = async () => {
    try {
      const response = await axios.get("http://localhost:5001/api/clothes");
      setClothes(response.data);
    } catch (error) {
      console.error("Error fetching clothes:", error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleOfferTypeChange = (type) => {
    setFormData(prev => ({
      ...prev,
      offerType: type
    }));
    setSelectedProducts([]);
  };

  const toggleProductSelection = (productId) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const submitData = {
      ...formData,
      applicableProducts: formData.offerType === "SPECIFIC_ITEM" ? selectedProducts : [],
    };

    try {
      if (editingId) {
        await axios.put(
          `http://localhost:5001/api/offers/${editingId}`,
          submitData
        );
        alert("Offer updated successfully!");
      } else {
        await axios.post("http://localhost:5001/api/offers", submitData);
        alert("Offer created successfully!");
      }
      resetForm();
      fetchOffers();
    } catch (error) {
      console.error("Error saving offer:", error);
      alert("Error saving offer");
    }
  };

  const handleEdit = (offer) => {
    setFormData({
      title: offer.title || "",
      description: offer.description || "",
      offerType: offer.offerType || "SPECIFIC_ITEM",
      discountType: offer.discountType || "PERCENTAGE",
      discountValue: offer.discountValue || "",
      promoCode: offer.promoCode || "",
      expiryDate: offer.expiryDate?.split("T")[0] || "",
      isActive: offer.isActive !== false,
      buyQuantity: offer.buyQuantity || "",
      getQuantity: offer.getQuantity || "",
      minimumAmount: offer.minimumAmount || "",
    });
    setSelectedProducts(offer.applicableProducts || []);
    setEditingId(offer._id);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this offer?")) {
      try {
        await axios.delete(`http://localhost:5001/api/offers/${id}`);
        alert("Offer deleted successfully!");
        fetchOffers();
      } catch (error) {
        console.error("Error deleting offer:", error);
        alert("Error deleting offer");
      }
    }
  };

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      offerType: "SPECIFIC_ITEM",
      discountType: "PERCENTAGE",
      discountValue: "",
      promoCode: "",
      expiryDate: "",
      isActive: true,
      buyQuantity: "",
      getQuantity: "",
      minimumAmount: "",
    });
    setSelectedProducts([]);
    setEditingId(null);
    setShowForm(false);
  };

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <span></span>
            <span></span>
            <span></span>
          </button>
          <h1>SWAG <span className="admin-text">Admin</span></h1>
        </div>
        <div className="header-right">
          <button className="icon-btn">
            <FiBell />
            <span className="notification-badge">3</span>
          </button>
          <button className="icon-btn">
            <FiSettings />
          </button>
          <div className="user-profile">
            <div className="user-avatar-small">
              <FiUser />
            </div>
            <span>{user?.email || "Admin"}</span>
          </div>
        </div>
      </header>

      <div className="admin-content">
        {/* Sidebar */}
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-header">
            <h2><span className="logo-highlight">SWAG</span> Dashboard</h2>
          </div>
          <nav className="sidebar-nav">
            <ul>
              <li onClick={() => navigate("/dashboard")} className={location.pathname === "/dashboard" ? "active" : ""}>
                <FiHome /> Dashboard
              </li>
              <li onClick={() => navigate("/admin")} className={location.pathname === "/admin" ? "active" : ""}>
                <FiPackage /> Products
              </li>
              <li onClick={() => navigate("/orders")} className={location.pathname === "/orders" ? "active" : ""}>
                <FiShoppingCart /> Orders
              </li>
              <li onClick={() => navigate("/finance")} className={location.pathname === "/finance" ? "active" : ""}>
                <FiDollarSign /> Finance
              </li>
              <li onClick={() => navigate("/inventory")} className={location.pathname === "/inventory" ? "active" : ""}>
                <FiPackage /> Inventory
              </li>
              <li onClick={() => navigate("/reviews")} className={location.pathname === "/reviews" ? "active" : ""}>
                <FiStar /> Reviews
              </li>
              <li onClick={() => navigate("/admin-offers")} className={location.pathname === "/admin-offers" ? "active" : ""}>
                <FiTag /> Offers Management
              </li>
            </ul>
          </nav>
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={() => { logout(); navigate("/auth"); }}>
              <FiLogOut /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="admin-main">
          <div className="card">
            <div className="card-header">
              <h2>{editingId ? "Edit Offer" : "Create New Offer"}</h2>
              <button
                className="btn-primary"
                onClick={() => {
                  if (showForm) resetForm();
                  else setShowForm(true);
                }}
              >
                <FiPlus /> {showForm ? "Cancel" : "New Offer"}
              </button>
            </div>

            {showForm && (
              <form onSubmit={handleSubmit} className="admin-form">
                <div className="form-grid">
                  <div className="form-group">
                    <label>Offer Title *</label>
                    <input
                      name="title"
                      placeholder="e.g., Summer Sale 2024"
                      value={formData.title}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Promo Code</label>
                    <input
                      name="promoCode"
                      placeholder="e.g., SUMMER20"
                      value={formData.promoCode}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>Offer Type *</label>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "8px" }}>
                      {["SPECIFIC_ITEM", "ALL_ITEMS", "BUY_X_GET_Y", "THRESHOLD"].map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleOfferTypeChange(type)}
                          style={{
                            padding: "8px 16px",
                            borderRadius: "6px",
                            border: formData.offerType === type ? "2px solid #667eea" : "1px solid #ccc",
                            background: formData.offerType === type ? "#f0f4ff" : "#fff",
                            color: formData.offerType === type ? "#667eea" : "#333",
                            cursor: "pointer",
                            fontWeight: formData.offerType === type ? "600" : "400",
                          }}
                        >
                          {type.replace(/_/g, " ")}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Discount Type *</label>
                    <select
                      name="discountType"
                      value={formData.discountType}
                      onChange={handleInputChange}
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FLAT">Flat Amount (Rs.)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>
                      {formData.discountType === "PERCENTAGE"
                        ? "Discount (%)"
                        : "Discount Amount (Rs.)"}
                      *
                    </label>
                    <input
                      name="discountValue"
                      type="number"
                      placeholder="0"
                      value={formData.discountValue}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {formData.offerType === "BUY_X_GET_Y" && (
                    <>
                      <div className="form-group">
                        <label>Buy Quantity *</label>
                        <input
                          name="buyQuantity"
                          type="number"
                          placeholder="e.g., 2"
                          value={formData.buyQuantity}
                          onChange={handleInputChange}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>Get Quantity *</label>
                        <input
                          name="getQuantity"
                          type="number"
                          placeholder="e.g., 1"
                          value={formData.getQuantity}
                          onChange={handleInputChange}
                          required
                        />
                      </div>
                    </>
                  )}

                  {formData.offerType === "THRESHOLD" && (
                    <div className="form-group">
                      <label>Minimum Cart Amount (Rs.) *</label>
                      <input
                        name="minimumAmount"
                        type="number"
                        placeholder="e.g., 5000"
                        value={formData.minimumAmount}
                        onChange={handleInputChange}
                        required
                      />
                    </div>
                  )}

                  <div className="form-group full-width">
                    <label>Description</label>
                    <textarea
                      name="description"
                      placeholder="Offer details..."
                      value={formData.description}
                      onChange={handleInputChange}
                      rows="3"
                    />
                  </div>

                  <div className="form-group">
                    <label>Expiry Date</label>
                    <input
                      name="expiryDate"
                      type="date"
                      value={formData.expiryDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <label>Active</label>
                    <input
                      name="isActive"
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                {formData.offerType === "SPECIFIC_ITEM" && (
                  <div className="form-group full-width">
                    <label>Select Products</label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "10px", marginTop: "10px" }}>
                      {clothes.map(cloth => (
                        <div
                          key={cloth._id}
                          onClick={() => toggleProductSelection(cloth._id)}
                          style={{
                            padding: "10px",
                            border: selectedProducts.includes(cloth._id) ? "2px solid #667eea" : "1px solid #e2e8f0",
                            borderRadius: "8px",
                            cursor: "pointer",
                            background: selectedProducts.includes(cloth._id) ? "#f0f4ff" : "#fff",
                            textAlign: "center",
                          }}
                        >
                          <img src={cloth.image} alt={cloth.name} style={{ width: "100%", height: "80px", objectFit: "cover", borderRadius: "4px", marginBottom: "5px" }} />
                          <p style={{ marginBottom: "5px", fontSize: "12px" }}>{cloth.name}</p>
                          <p style={{ fontSize: "11px", color: "#7c3aed" }}>Rs. {cloth.price}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
                  <button type="submit" className="btn-primary">
                    <FiPlus /> {editingId ? "Update Offer" : "Create Offer"}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={resetForm}
                    style={{ backgroundColor: "#e2e8f0", color: "#333" }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Offers List */}
          <div className="card" style={{ marginTop: "30px" }}>
            <div className="card-header">
              <h3>Offers ({offers.length})</h3>
            </div>
            {offers.length === 0 ? (
              <p style={{ padding: "20px", textAlign: "center", color: "#718096" }}>
                No offers created yet. Create one to get started!
              </p>
            ) : (
              <div className="products-table-container">
                <table className="products-table">
                  <thead>
                    <tr>
                      <th>TITLE</th>
                      <th>TYPE</th>
                      <th>DISCOUNT</th>
                      <th>PROMO CODE</th>
                      <th>EXPIRES</th>
                      <th>STATUS</th>
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offers.map(offer => (
                      <tr key={offer._id}>
                        <td><strong>{offer.title}</strong></td>
                        <td>{offer.offerType?.replace(/_/g, " ")}</td>
                        <td>
                          {offer.discountType === "PERCENTAGE"
                            ? `${offer.discountValue}%`
                            : `Rs. ${offer.discountValue}`}
                        </td>
                        <td>{offer.promoCode || "-"}</td>
                        <td>
                          {offer.expiryDate
                            ? new Date(offer.expiryDate).toLocaleDateString()
                            : "-"}
                        </td>
                        <td>
                          <span
                            style={{
                              padding: "4px 8px",
                              borderRadius: "4px",
                              fontSize: "12px",
                              backgroundColor: offer.isActive ? "#dcfce7" : "#fee2e2",
                              color: offer.isActive ? "#166534" : "#991b1b",
                            }}
                          >
                            {offer.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button
                              onClick={() => handleEdit(offer)}
                              style={{
                                padding: "4px 8px",
                                backgroundColor: "#667eea",
                                color: "#fff",
                                border: "none",
                                borderRadius: "4px",
                                cursor: "pointer",
                              }}
                            >
                              <FiEdit /> Edit
                            </button>
                            <button
                              onClick={() => handleDelete(offer._id)}
                              style={{
                                padding: "4px 8px",
                                backgroundColor: "#f56565",
                                color: "#fff",
                                border: "none",
                                borderRadius: "4px",
                                cursor: "pointer",
                              }}
                            >
                              <FiTrash2 /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminOffers;
