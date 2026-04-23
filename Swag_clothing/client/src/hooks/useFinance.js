// hooks/useFinance.js
// MVC Layer: Model (React) – Encapsulates all Finance state and API calls

import { useState, useCallback } from "react";
import { axiosInstance as axios } from "../context/AuthContext";

const API = "/finance";

const useFinance = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState([]);
  const [budgetStatus, setBudgetStatus] = useState(null);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(API);
      // Handle the response structure { data: [...], pagination: {...} }
      setEntries(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch (err) {
      console.error("Failed to fetch finance entries", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const addEntry = async (data) => {
    const res = await axios.post(API, data);
    await fetchEntries();
    return res.data;
  };

  const updateEntry = async (id, data) => {
    const res = await axios.put(`${API}/${id}`, data);
    await fetchEntries();
    return res.data;
  };

  const deleteEntry = async (id) => {
    await axios.delete(`${API}/${id}`);
    await fetchEntries();
  };

  /** Fetch monthly revenue report for line chart */
  const fetchReport = async () => {
    const res = await axios.get(`${API}/report`);
    setReport(res.data);
    return res.data;
  };

  /**
   * Get budget status for a specific month
   * Returns: { budgetAmount, totalExpense, overBudget, profitAlert: 'green'|'red' }
   */
  const fetchBudgetStatus = async (month) => {
    const m = month || new Date().toISOString().slice(0, 7);
    const res = await axios.get(`${API}/budget?month=${m}`);
    setBudgetStatus(res.data);
    return res.data;
  };

  /** Save monthly budget target */
  const saveBudget = async (month, budgetAmount, targetProfit) => {
    const res = await axios.put(`${API}/budget`, { month, budgetAmount, targetProfit });
    return res.data;
  };

  return {
    entries,
    loading,
    report,
    budgetStatus,
    fetchEntries,
    addEntry,
    updateEntry,
    deleteEntry,
    fetchReport,
    fetchBudgetStatus,
    saveBudget,
  };
};

export default useFinance;
