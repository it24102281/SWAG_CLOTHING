/**
 * OrdersSection.js
 * Orders management section for admin dashboard
 * Extract of Orders.js content without the full page wrapper/sidebar
 */

import React, { useEffect, useState, useCallback, useRef } from "react";
import { axiosInstance as axios } from "../../context/AuthContext";
import { FiEye, FiCheckCircle, FiXCircle, FiClock, FiFilter, FiRefreshCw, FiSearch } from "react-icons/fi";
import "./OrdersSection.css";

export default function OrdersSection() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const isFetchingRef = useRef(false);

  const fetchOrders = useCallback(async ({ background = false } = {}) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (!background) {
      setLoading(true);
    }

    try {
      const response = await axios.get("/orders");
      const ordersData = response.data?.data || response.data || [];
      setOrders(Array.isArray(ordersData) ? ordersData : []);
    } catch (error) {
      console.error("Error fetching orders:", error);
      setOrders([]);
    } finally {
      isFetchingRef.current = false;
      if (!background) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders({ background: false });

    // Poll less frequently and only when the tab is visible.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOrders({ background: true });
      }
    }, 15000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchOrders({ background: true });
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchOrders]);

  const filtered = (Array.isArray(orders) ? orders : []).filter(order => {
    const matchStatus = filterStatus === "all" || order.status?.toLowerCase() === filterStatus;
    const matchSearch = order._id?.includes(searchTerm) ||
      order.userInfo?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.userInfo?.address?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchSearch;
  });

  const formatStatus = (status) => {
    const normalized = (status || "pending").toLowerCase();
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  };

  const getItemCount = (order) => {
    if (!Array.isArray(order?.items)) return 0;
    return order.items.reduce((sum, item) => sum + (Number(item?.quantity) || 0), 0);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "completed":
        return <FiCheckCircle className="icon-green" />;
      case "cancelled":
        return <FiXCircle className="icon-red" />;
      case "pending":
        return <FiClock className="icon-orange" />;
      case "processing":
        return <FiClock className="icon-orange" />;
      case "shipped":
        return <FiCheckCircle className="icon-green" />;
      case "delivered":
        return <FiCheckCircle className="icon-green" />;
      default:
        return <FiClock />;
    }
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    if (!orderId || !nextStatus) return;

    setUpdatingOrderId(orderId);
    try {
      await axios.put(`/orders/${orderId}/status`, { status: nextStatus });
      setOrders((prev) => prev.map((order) => (
        order._id === orderId ? { ...order, status: nextStatus } : order
      )));

      setSelectedOrder((prev) => (
        prev && prev._id === orderId ? { ...prev, status: nextStatus } : prev
      ));
    } catch (error) {
      console.error("Error updating order status:", error);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <div className="orders-section">
      <div className="section-header">
        <h2>Orders Management</h2>
        <button onClick={() => fetchOrders({ background: false })} className="refresh-btn">
          <FiRefreshCw /> Refresh
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <FiSearch />
          <input
            type="text"
            placeholder="Search by Order ID, Customer Name or Address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="filter-select"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div className="loading">Loading orders...</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">No orders found</div>
      ) : (
        <div className="orders-table">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(order => (
                <tr key={order._id}>
                  <td className="order-id">{order._id?.slice(-6).toUpperCase()}</td>
                  <td>
                    <div>
                      <strong>{order.userInfo?.name || "Guest"}</strong>
                    </div>
                  </td>
                  <td>{getItemCount(order)}</td>
                  <td className="amount">Rs {order.total?.toFixed(2) || "0.00"}</td>
                  <td>
                    <div className="status-cell">
                      <span className={`status ${(order.status || "pending").toLowerCase()}`}>
                        {getStatusIcon(order.status)}
                        {formatStatus(order.status)}
                      </span>
                      <select
                        className="status-update-select"
                        value={(order.status || "pending").toLowerCase()}
                        onChange={(e) => handleStatusChange(order._id, e.target.value)}
                        disabled={updatingOrderId === order._id}
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </td>
                  <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button className="view-btn" onClick={() => setSelectedOrder(order)}>
                      <FiEye /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrder && (
        <div className="order-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="order-modal" onClick={(e) => e.stopPropagation()}>
            <div className="order-modal-header">
              <h3>Order Details</h3>
              <button className="order-modal-close" onClick={() => setSelectedOrder(null)}>X</button>
            </div>

            <div className="order-modal-grid">
              <div><strong>Order ID:</strong> #{selectedOrder._id?.slice(-8).toUpperCase()}</div>
              <div><strong>Status:</strong> {formatStatus(selectedOrder.status)}</div>
              <div><strong>Customer:</strong> {selectedOrder.userInfo?.name || "Guest"}</div>
              <div><strong>Address:</strong> {selectedOrder.userInfo?.address || "No address"}</div>
              <div><strong>Payment:</strong> {selectedOrder.paymentMethod || "N/A"}</div>
              <div><strong>Total:</strong> Rs {selectedOrder.total?.toFixed(2) || "0.00"}</div>
            </div>

            <div className="order-items-list">
              <h4>Items</h4>
              {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 ? (
                selectedOrder.items.map((item, idx) => (
                  <div className="order-item-row" key={`${item.name || 'item'}-${idx}`}>
                    <div className="order-item-main">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name || "Product"}
                          className="order-item-thumb"
                          loading="lazy"
                        />
                      )}
                      <span className="order-item-name">{item.name || "Unnamed item"}</span>
                    </div>
                    <span>Qty: {item.quantity || 0}</span>
                    <span>Rs {Number(item.price || 0).toFixed(2)}</span>
                  </div>
                ))
              ) : (
                <p>No items available for this order.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
