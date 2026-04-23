// hooks/useOrders.js
// MVC Layer: Model (React) – Encapsulates all Order state and API calls

import { useState, useCallback } from "react";
import { axiosInstance as axios } from "../context/AuthContext";

const API = "/orders";

const useOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [monthlyReport, setMonthlyReport] = useState([]);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(API);
      // Backend returns { data: orders[], pagination: {...} }
      // Extract the orders array correctly
      const ordersData = res.data?.data || res.data || [];
      const safOrders = Array.isArray(ordersData) ? ordersData : [];
      setOrders(safOrders);
      console.log("Orders fetched successfully:", safOrders.length, "orders");
    } catch (err) {
      console.error("Failed to fetch orders", err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Create new order */
  const createOrder = async (orderData) => {
    const res = await axios.post(API, orderData);
    return res.data;
  };

  /** Update order fulfillment status */
  const updateStatus = async (id, status) => {
    await axios.put(`${API}/${id}/status`, { status });
    await fetchOrders();
  };

  /**
   * Cancel order
   * isAdmin: true skips the 3h window check on the server
   */
  const cancelOrder = async (id, reason = "", isAdmin = false) => {
    const res = await axios.put(`${API}/${id}/cancel`, { reason, isAdmin });
    await fetchOrders();
    return res.data;
  };

  /** Update payment status */
  const updatePaymentStatus = async (id, status) => {
    await axios.put(`${API}/${id}/payment`, { status });
    await fetchOrders();
  };

  /** Get invoice data for printing */
  const getInvoice = async (id) => {
    const res = await axios.get(`${API}/${id}/invoice`);
    return res.data;
  };

  /** Fetch monthly order report data */
  const fetchMonthlyReport = async () => {
    const res = await axios.get(`${API}/report/monthly`);
    setMonthlyReport(res.data);
    return res.data;
  };

  /** Delete an order (admin, not if shipped) */
  const deleteOrder = async (id) => {
    await axios.delete(`${API}/${id}`);
    await fetchOrders();
  };

  return {
    orders,
    loading,
    monthlyReport,
    fetchOrders,
    createOrder,
    updateStatus,
    cancelOrder,
    updatePaymentStatus,
    getInvoice,
    fetchMonthlyReport,
    deleteOrder,
  };
};

export default useOrders;
export { useOrders };
