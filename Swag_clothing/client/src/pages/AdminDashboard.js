import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Routes, Route, useLocation } from "react-router-dom";
import {
  FiHome, FiPackage, FiShoppingCart, FiDollarSign, FiLogOut,
  FiBell, FiUser, FiSettings, FiMenu, FiX, FiTag, FiStar
} from "react-icons/fi";
import "./Admin.css";

// Import admin section components
import InventoryPage from "./InventoryPage";
import AdminOrdersDashboard from "./sections/AdminOrdersDashboard";
import FinanceSection from "./sections/FinanceSection";
import ReviewsPage from "./ReviewsPage";
import OffersAdminSection from "./sections/OffersAdminSection";
import DashboardOverview from "./sections/DashboardOverview";

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Navigate to admin auth if not admin
  if (!user || user.email !== "admin@swag.com") {
    navigate("/auth");
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const navItems = [
    { path: "/admin-dashboard/overview", icon: <FiHome />, label: "Dashboard" },
    { path: "/admin-dashboard/inventory", icon: <FiPackage />, label: "Inventory" },
    { path: "/admin-dashboard/orders", icon: <FiShoppingCart />, label: "Orders" },
    { path: "/admin-dashboard/finance", icon: <FiDollarSign />, label: "Finance" },
    { path: "/admin-dashboard/reviews", icon: <FiStar />, label: "Reviews" },
    { path: "/admin-dashboard/offers", icon: <FiTag />, label: "Offers" },
  ];

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle sidebar">
            {sidebarOpen ? <FiX /> : <FiMenu />}
          </button>
          <h1>SWAG <span className="admin-text">Inventory OS</span></h1>
        </div>
        <div className="header-right">
          <button className="icon-btn"><FiBell /></button>
          <button className="icon-btn"><FiSettings /></button>
          <div className="user-profile">
            <div className="user-avatar-small"><FiUser /></div>
            <span>{user?.email || "Admin"}</span>
          </div>
        </div>
      </header>

      <div className="admin-content">
        {/* Sidebar Navigation */}
        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="sidebar-header">
            <h2><span className="logo-highlight">SWAG</span> Admin</h2>
          </div>
          <nav className="sidebar-nav">
            <ul>
              {navItems.map((item) => (
                <li
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={isActive(item.path) ? "active" : ""}
                >
                  {item.icon} {item.label}
                </li>
              ))}
            </ul>
          </nav>
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={handleLogout}>
              <FiLogOut /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="admin-main">
          <Routes>
            <Route path="/overview" element={<DashboardOverview />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/orders" element={<AdminOrdersDashboard />} />
            <Route path="/finance" element={<FinanceSection />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/offers" element={<OffersAdminSection />} />
            {/* Default to overview */}
            <Route path="/" element={<DashboardOverview />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
