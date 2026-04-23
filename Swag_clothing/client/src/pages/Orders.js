import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth, axiosInstance as axios } from "../context/AuthContext";
import { useOrders } from "../hooks/useOrders";
import {
  FiHome,
  FiPackage,
  FiShoppingCart,
  FiDollarSign,
  FiCreditCard,
  FiLogOut,
  FiBell,
  FiUser,
  FiSettings,
  FiHelpCircle,
  FiMessageSquare,
  FiMenu,
  FiEye,
  FiEdit,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiFilter,
  FiRefreshCw,
  FiDownload,
  FiSearch,
  FiStar,
  FiTag
} from "react-icons/fi";
import "./Orders.css";

function Orders() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const { user, logout } = useAuth();
  const { orders = [], loading = false, fetchOrders } = useOrders();

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user || user.email !== "admin@swag.com") {
      navigate("/auth");
      return;
    }
    
    // Initial fetch
    fetchOrders();
    
    // Auto-refresh orders every 5 seconds to show new customer orders
    const interval = setInterval(() => {
      fetchOrders();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [user, navigate, fetchOrders]);

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await axios.put(`http://localhost:5001/api/orders/${orderId}`, {
        status: newStatus
      });
      // Refresh orders list immediately
      setTimeout(() => fetchOrders(), 300);
      alert(`Order status updated to ${newStatus}`);
    } catch (err) {
      console.error("Update failed:", err);
      alert(`Failed to update order status: ${err.response?.data?.message || err.message}`);
    }
  };

  const filteredOrders = (Array.isArray(orders) ? orders : []).filter(order => {
    const matchesStatus = filterStatus === "all" || order.status?.toLowerCase() === filterStatus;
    const matchesSearch = searchTerm === "" || 
      order.userInfo?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order._id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.userInfo?.phone?.includes(searchTerm);
    
    return matchesStatus && matchesSearch;
  });

  const safeOrders = Array.isArray(orders) ? orders : [];
  
  const statusOptions = [
    { value: "all", label: "All Orders", color: "#667eea", icon: FiShoppingCart, count: safeOrders.length },
    { value: "pending", label: "Pending", color: "#f093fb", icon: FiClock, count: safeOrders.filter(o => o.status === 'pending').length },
    { value: "processing", label: "Processing", color: "#4facfe", icon: FiSettings, count: safeOrders.filter(o => o.status === 'processing').length },
    { value: "shipped", label: "Shipped", color: "#43e97b", icon: FiCheckCircle, count: safeOrders.filter(o => o.status === 'shipped').length },
    { value: "delivered", label: "Delivered", color: "#38f9d7", icon: FiCheckCircle, count: safeOrders.filter(o => o.status === 'delivered').length },
    { value: "cancelled", label: "Cancelled", color: "#f5576c", icon: FiXCircle, count: safeOrders.filter(o => o.status === 'cancelled').length }
  ];

  const getStatusColor = (status) => {
    const option = statusOptions.find(opt => opt.value === status?.toLowerCase());
    return option ? option.color : "#718096";
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusIcon = (status) => {
    switch(status?.toLowerCase()) {
      case 'pending': return <FiClock />;
      case 'processing': return <FiSettings />;
      case 'shipped': return <FiCheckCircle />;
      case 'delivered': return <FiCheckCircle />;
      case 'cancelled': return <FiXCircle />;
      default: return <FiClock />;
    }
  };

  const totalRevenue = safeOrders.reduce((sum, order) => sum + (order.total || 0), 0);
  const pendingOrders = safeOrders.filter(o => o.status === 'pending').length;

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <FiMenu />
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
              <li onClick={() => navigate("/offers")} className={location.pathname === "/offers" ? "active" : ""}>
                <FiTag /> Offers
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
          {/* Page Header */}
          <div className="page-header">
            <div>
              <h2 className="page-title">Order Management</h2>
              <p className="page-subtitle">Track, manage, and update customer orders</p>
            </div>
            <div className="header-actions">
              <button className="btn-icon">
                <FiDownload /> Export
              </button>
              <button className="btn-primary" onClick={fetchOrders}>
                <FiRefreshCw /> Refresh
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="dashboard-stats">
            <div className="stat-card modern-card">
              <div className="stat-icon-circle" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                <FiShoppingCart />
              </div>
              <div className="stat-content">
                <span className="stat-label">Total Orders</span>
                <span className="stat-number">{orders.length}</span>
                <span className="stat-trend positive">+12% from last month</span>
              </div>
            </div>

            <div className="stat-card modern-card">
              <div className="stat-icon-circle" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                <FiClock />
              </div>
              <div className="stat-content">
                <span className="stat-label">Pending</span>
                <span className="stat-number">{pendingOrders}</span>
                <span className="stat-trend warning">Requires attention</span>
              </div>
            </div>

            <div className="stat-card modern-card">
              <div className="stat-icon-circle" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                <FiDollarSign />
              </div>
              <div className="stat-content">
                <span className="stat-label">Total Revenue</span>
                <span className="stat-number">${totalRevenue.toFixed(2)}</span>
                <span className="stat-trend positive">+$1,250 this week</span>
              </div>
            </div>
          </div>

          {/* Filter Section */}
          <div className="filter-section">
            <div className="search-box">
              <FiSearch className="search-icon" />
              <input
                type="text"
                placeholder="Search orders by ID, customer name, or phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
            
            <div className="status-filters">
              {statusOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    className={`status-filter-btn ${filterStatus === option.value ? 'active' : ''}`}
                    onClick={() => setFilterStatus(option.value)}
                    style={{
                      '--status-color': option.color,
                      '--status-light': `${option.color}20`
                    }}
                  >
                    <Icon />
                    <span>{option.label}</span>
                    <span className="status-count">{option.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Orders Table */}
          <div className="modern-card table-card">
            <div className="table-header">
              <div>
                <h3>All Orders ({filteredOrders.length})</h3>
                <p className="table-subtitle">Showing all orders matching your criteria</p>
              </div>
              <div className="table-controls">
                <button className="table-control-btn">
                  <FiFilter /> Filter
                </button>
                <select className="sort-select">
                  <option>Sort by: Newest</option>
                  <option>Sort by: Oldest</option>
                  <option>Sort by: Amount</option>
                  <option>Sort by: Status</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>Loading orders...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="empty-state">
                <FiShoppingCart size={64} className="empty-icon" />
                <h4>No orders found</h4>
                <p>There are no orders matching your filter criteria. Try changing your search or filters.</p>
                <button className="btn-primary" onClick={() => { setSearchTerm(''); setFilterStatus('all'); }}>
                  Clear Filters
                </button>
              </div>
            ) : (
              <>
                <div className="table-responsive">
                  <table className="modern-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order._id}>
                          <td>
                            <div className="order-id-cell">
                              <span className="order-id">#{order._id.slice(-8).toUpperCase()}</span>
                            </div>
                          </td>
                          <td>
                            <div className="customer-cell">
                              <div className="customer-avatar">
                                {order.userInfo?.name?.charAt(0) || 'G'}
                              </div>
                              <div className="customer-details">
                                <span className="customer-name">{order.userInfo?.name || 'Guest'}</span>
                                <span className="customer-phone">{order.userInfo?.phone || 'No phone'}</span>
                                <span className="customer-address">{order.userInfo?.address || 'No address'}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="items-cell">
                              {order.items?.slice(0, 2).map((item, i) => (
                                <div key={i} className="order-item-tag">
                                  {item.name} ×{item.quantity}
                                </div>
                              ))}
                              {order.items?.length > 2 && (
                                <div className="more-items-tag">
                                  +{order.items.length - 2} more
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="amount-cell">
                              <span className="amount-value">${order.total?.toFixed(2) || '0.00'}</span>
                            </div>
                          </td>
                          <td>
                            <div className="status-cell">
                              <select
                                value={order.status || 'pending'}
                                onChange={(e) => updateOrderStatus(order._id, e.target.value)}
                                className="status-select"
                                style={{ color: getStatusColor(order.status) }}
                              >
                                <option value="pending">Pending</option>
                                <option value="processing">Processing</option>
                                <option value="shipped">Shipped</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                            </div>
                          </td>
                          <td>
                            <div className="payment-cell">
                              <span className={`payment-method ${order.paymentMethod?.toLowerCase()}`}>
                                {order.paymentMethod || 'COD'}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="date-cell">
                              <span className="date-value">{formatDate(order.createdAt)}</span>
                              <span className="time-value">{new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </td>
                          <td>
                            <div className="action-cell">
                              <button 
                                className="action-btn"
                                onClick={() => navigate(`/order/${order._id}`)}
                                title="View Details"
                              >
                                <FiEye />
                              </button>
                              <button 
                                className="action-btn edit"
                                onClick={() => navigate(`/admin/edit-order/${order._id}`)}
                                title="Edit Order"
                              >
                                <FiEdit />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                {/* Table Footer */}
                <div className="table-footer">
                  <div className="table-info">
                    Showing {filteredOrders.length} of {orders.length} orders
                  </div>
                  <div className="pagination">
                    <button className="pagination-btn" disabled>
                      Previous
                    </button>
                    <div className="page-numbers">
                      <button className="page-btn active">1</button>
                      <button className="page-btn">2</button>
                      <button className="page-btn">3</button>
                      <span className="page-dots">...</span>
                      <button className="page-btn">5</button>
                    </div>
                    <button className="pagination-btn">
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default Orders;