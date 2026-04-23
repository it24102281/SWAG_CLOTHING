// hooks/useInventory.js
// MVC Layer: Model (React) – Encapsulates all Inventory state and API calls
// Container components (pages) use this hook as their data source

import { useState, useCallback } from "react";
import { axiosInstance as axios } from "../context/AuthContext";

const API = "/clothes";

/**
 * useInventory – Custom React hook for Inventory Management
 * Returns state and actions; the page component just renders the data
 */
const useInventory = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [report, setReport] = useState(null);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [topSellers, setTopSellers] = useState([]);

  /** Fetch all products */
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(API);
      // Backend returns { data: [...], pagination: {...} }
      setProducts(res.data.data || res.data);
    } catch (err) {
      setError("Failed to fetch products");
    } finally {
      setLoading(false);
    }
  }, []);

  /** Add a new product */
  const createProduct = async (formData) => {
    try {
      const res = await axios.post(API, formData);
      await fetchProducts();
      await fetchTopSellers();
      await fetchLowStockAlerts();
      return res.data;
    } catch (err) {
      console.error("Error creating product:", err);
      throw err;
    }
  };

  /** Edit an existing product */
  const updateProduct = async (id, formData) => {
    const isMultipart = typeof FormData !== "undefined" && formData instanceof FormData;
    const res = await axios.put(`${API}/${id}`, formData, isMultipart ? { headers: { "Content-Type": "multipart/form-data" } } : undefined);
    await fetchProducts();
    await fetchLowStockAlerts();
    return res.data;
  };

  /** Update stock only */
  const updateStock = async (id, stock) => {
    const res = await axios.patch(`${API}/${id}/stock`, { quantity: stock });
    await fetchProducts();
    await fetchLowStockAlerts();
    return res.data;
  };

  /** Delete a product */
  const deleteProduct = async (id) => {
    await axios.delete(`${API}/${id}`);
    await fetchProducts();
    await fetchLowStockAlerts();
  };

  /** Fetch inventory report (totals, top sellers) */
  const fetchReport = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/report`);
      setReport(res.data);
      return res.data;
    } catch (err) {
      console.error("Error fetching report:", err);
      setReport(null);
      return null;
    }
  }, []);

  /** Fetch low stock alert items */
  const fetchLowStockAlerts = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/low-stock`);
      const alerts = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      const count = typeof res.data?.count === "number" ? res.data.count : alerts.length;
      const threshold = typeof res.data?.threshold === "number" ? res.data.threshold : 10;

      setLowStockAlerts(alerts);
      setLowStockCount(count);
      setLowStockThreshold(threshold);
      return alerts;
    } catch (err) {
      console.error("Error fetching low stock alerts:", err);
      setLowStockAlerts([]);
      setLowStockCount(0);
      setLowStockThreshold(10);
      return [];
    }
  }, []);

  /** Fetch top-selling products */
  const fetchTopSellers = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/top-sellers`);
      setTopSellers(res.data);
      return res.data;
    } catch (err) {
      console.error("Error fetching top sellers:", err);
      setTopSellers([]);
      return [];
    }
  }, []);

  return {
    products,
    loading,
    error,
    report,
    lowStockAlerts,
    lowStockCount,
    lowStockThreshold,
    topSellers,
    fetchProducts,
    createProduct,
    updateProduct,
    updateStock,
    deleteProduct,
    fetchReport,
    fetchLowStockAlerts,
    fetchTopSellers,
  };
};

export default useInventory;
