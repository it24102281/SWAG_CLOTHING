/**
 * FinanceSection.js
 * Complete Finance Management CRUD with Reports
 */

import React, { useEffect, useState } from "react";
import { axiosInstance as axios } from "../../context/AuthContext";
import { FiPlus, FiEdit, FiTrash2, FiTrendingUp, FiTrendingDown, FiRefreshCw, FiDownload, FiX, FiEye, FiRotateCcw, FiCalendar, FiChevronDown, FiInbox, FiZap, FiShield, FiBarChart2, FiPieChart, FiAlertTriangle, FiCheckCircle, FiInfo } from "react-icons/fi";
import { jsPDF } from "jspdf";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { useAuth } from "../../context/AuthContext";
import "./FinanceSection.css";

const TRANSACTION_TYPES = ["Income", "Expense", "Refund"];
const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Card", "Online Payment"];
const PAYMENT_STATUSES = ["Pending", "Completed", "Failed", "Cancelled"];
const CATEGORY_BY_TYPE = {
  Income: ["Sales", "Manual Income", "Other Income"],
  Expense: ["Salary", "Rent", "Marketing", "Utilities", "Other Expense"],
  Refund: ["Customer Refund", "Return Refund"],
};
const MAX_TRANSACTION_AMOUNT = 1000000;
const MIN_DESCRIPTION_LENGTH = 5;
const MAX_DESCRIPTION_LENGTH = 200;
const MAX_NOTES_LENGTH = 500;
const REPORT_PIE_COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#8b5cf6"];

export default function FinanceSection() {
  const { user } = useAuth();
  const getCurrentMonth = () => new Date().toISOString().slice(0, 7);
  const getTodayDate = () => new Date().toISOString().slice(0, 10);
  const getMinimumTransactionDate = () => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 10);
    return date.toISOString().slice(0, 10);
  };

  // Generate unique transaction ID
  const generateTransactionId = () => {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `TXN-${date}-${random}`;
  };

  const isMeaninglessDescription = (value) => {
    const normalized = String(value || "").toLowerCase().replace(/\s+/g, "");
    if (["test", "aaa", "12345", "qwerty", "abcde"].includes(normalized)) {
      return true;
    }
    return /^([a-z0-9])\1{3,}$/i.test(normalized);
  };

  const hasUnsafeHtml = (value) => /<[^>]*>/.test(String(value || ""));

  const validateTransactionForm = (formData) => {
    const type = String(formData.type || "").trim();
    const category = String(formData.category || "").trim();
    const amountRaw = String(formData.amount || "").trim();
    const paymentMethod = String(formData.paymentMethod || "").trim();
    const paymentStatus = String(formData.paymentStatus || "").trim();
    const transactionDate = String(formData.transactionDate || "").trim();
    const description = String(formData.description || "").trim();
    const notes = String(formData.notes || "").trim();

    if (!type || !TRANSACTION_TYPES.includes(type)) {
      return { ok: false, message: "Transaction type is required" };
    }

    if (!category || !CATEGORY_BY_TYPE[type]?.includes(category)) {
      return { ok: false, message: "Please select a valid category" };
    }

    if (!amountRaw) {
      return { ok: false, message: "Amount is required" };
    }

    if (!/^\d+(\.\d{1,2})?$/.test(amountRaw)) {
      return { ok: false, message: "Enter a valid amount" };
    }

    const amount = Number(amountRaw);
    if (!Number.isFinite(amount)) {
      return { ok: false, message: "Enter a valid amount" };
    }

    if (amount <= 0) {
      return { ok: false, message: "Amount must be greater than 0" };
    }

    if (amount > MAX_TRANSACTION_AMOUNT) {
      return { ok: false, message: `Amount cannot exceed Rs ${MAX_TRANSACTION_AMOUNT}` };
    }

    if (!paymentMethod || !PAYMENT_METHODS.includes(paymentMethod)) {
      return { ok: false, message: "Payment method is required" };
    }

    if (!paymentStatus || !PAYMENT_STATUSES.includes(paymentStatus)) {
      return { ok: false, message: "Payment status is required" };
    }

    if (!transactionDate) {
      return { ok: false, message: "Transaction date is required" };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) || Number.isNaN(new Date(`${transactionDate}T12:00:00`).getTime())) {
      return { ok: false, message: "Transaction date is required" };
    }

    if (transactionDate > getTodayDate()) {
      return { ok: false, message: "Future dates are not allowed" };
    }

    if (transactionDate < getMinimumTransactionDate()) {
      return { ok: false, message: "Transaction date is too old" };
    }

    if (!description) {
      return { ok: false, message: "Description is required" };
    }

    if (description.length < MIN_DESCRIPTION_LENGTH) {
      return { ok: false, message: `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters` };
    }

    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return { ok: false, message: "Description cannot exceed 200 characters" };
    }

    if (isMeaninglessDescription(description)) {
      return { ok: false, message: "Please enter a meaningful description" };
    }

    if (notes.length > MAX_NOTES_LENGTH) {
      return { ok: false, message: "Notes cannot exceed 500 characters" };
    }

    if (hasUnsafeHtml(description) || hasUnsafeHtml(notes)) {
      return { ok: false, message: "HTML/script tags are not allowed" };
    }

    return {
      ok: true,
      sanitized: {
        type,
        category,
        amount,
        paymentMethod,
        paymentStatus,
        transactionDate,
        description,
        notes,
      },
    };
  };

  // Form state
  const [form, setForm] = useState({
    type: "Income",
    amount: "",
    description: "",
    category: "Sales",
    transactionDate: getTodayDate(),
    paymentMethod: "Bank Transfer",
    paymentStatus: "Completed",
    referenceId: generateTransactionId(),
    notes: ""
  });

  // Data state
  const [entries, setEntries] = useState([]);
  const [orderIncome, setOrderIncome] = useState(0);
  const [comprehensiveReport, setComprehensiveReport] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [budgetForm, setBudgetForm] = useState({ budgetAmount: "", targetProfit: "" });
  const [savingBudget, setSavingBudget] = useState(false);
  const [deletingBudget, setDeletingBudget] = useState(false);
  const [budgetConfigured, setBudgetConfigured] = useState(false);
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetMonthError, setBudgetMonthError] = useState("");
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Filter state
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [dateRange, setDateRange] = useState({ from: "", to: "" });
  const [dateFilterError, setDateFilterError] = useState("");
  
  // View state
  const [activeTab, setActiveTab] = useState("list"); // list, reports
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [showAddTransactionModal, setShowAddTransactionModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [invoiceGeneratingId, setInvoiceGeneratingId] = useState(null);
  const [invoicePreviewOpen, setInvoicePreviewOpen] = useState(false);
  const [reportGenerating, setReportGenerating] = useState(false);
  const [reportPeriod, setReportPeriod] = useState("monthly"); // daily, weekly, monthly

  // ── INTELLIGENCE TAB STATE ──
  const [intPeriod, setIntPeriod] = useState("this_month");
  const [intCustomStart, setIntCustomStart] = useState("");
  const [intCustomEnd, setIntCustomEnd] = useState("");
  const [intDashboard, setIntDashboard] = useState(null);
  const [intInsights, setIntInsights] = useState([]);
  const [intBudgetAlert, setIntBudgetAlert] = useState(null);
  const [intLoading, setIntLoading] = useState(false);
  const [intExporting, setIntExporting] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);

  const INT_PERIODS = [
    { label: "Today", value: "today" },
    { label: "7 Days", value: "7d" },
    { label: "30 Days", value: "30d" },
    { label: "This Month", value: "this_month" },
    { label: "This Year", value: "this_year" },
    { label: "Custom", value: "custom" },
  ];

  const fmtInt = (n) => `Rs. ${Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtShortInt = (n) => { const v = Number(n || 0); if (v >= 1000000) return `Rs. ${(v/1000000).toFixed(1)}M`; if (v >= 1000) return `Rs. ${(v/1000).toFixed(1)}K`; return fmtInt(v); };

  const fetchIntelligence = async (period, customStart, customEnd) => {
    const p = { period };
    if (period === "custom") {
      if (!customStart || !customEnd) return;
      p.startDate = customStart;
      p.endDate = customEnd;
    }
    setIntLoading(true);
    try {
      const [dashRes, insightRes, alertRes] = await Promise.all([
        axios.get("/finance/dashboard", { params: p }),
        axios.get("/finance/insights", { params: p }),
        axios.get("/finance/budget-alerts", { params: { month: getCurrentMonth() } }),
      ]);
      setIntDashboard(dashRes.data);
      setIntInsights(insightRes.data?.insights || []);
      setIntBudgetAlert(alertRes.data);
    } catch (err) {
      console.error("Intelligence fetch error", err);
    } finally {
      setIntLoading(false);
    }
  };

  const fetchAuditLog = async () => {
    setAuditLoading(true);
    try {
      const res = await axios.get("/finance/audit");
      setAuditLogs(res.data?.data || []);
    } catch {}
    finally { setAuditLoading(false); }
  };

  const handleIntExport = async (type = "monthly") => {
    setIntExporting(true);
    try {
      const params = { period: intPeriod, type };
      if (intPeriod === "custom" && intCustomStart && intCustomEnd) {
        params.startDate = intCustomStart;
        params.endDate = intCustomEnd;
      }
      const res = await axios.get("/finance/export", { params, responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a"); a.href = url;
      a.download = `swag-finance-${type}-${Date.now()}.pdf`; a.click();
      window.URL.revokeObjectURL(url);
    } catch { alert("Failed to generate PDF report"); }
    finally { setIntExporting(false); }
  };

  // Fetch entries on mount
  useEffect(() => {
    fetchEntries();
  }, []);

  useEffect(() => {
    fetchOrderIncome(selectedMonth);
    fetchComprehensiveReport(selectedMonth);
    fetchBudgetStatus(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    if (activeTab === "intelligence") fetchIntelligence(intPeriod, intCustomStart, intCustomEnd);
    if (activeTab === "audit") fetchAuditLog();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, intPeriod, intCustomStart, intCustomEnd]);

  // Fetch entries from API
  const fetchEntries = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/finance");
      setEntries(Array.isArray(response.data) ? response.data : response.data.data || []);
    } catch (error) {
      console.error("Error fetching entries:", error);
      alert("Failed to fetch finance entries");
    } finally {
      setLoading(false);
    }
  };

  const fetchOrderIncome = async (month = selectedMonth) => {
    try {
      const response = await axios.get(`/finance/comprehensive?month=${month}`);
      setOrderIncome(response.data.orderIncome || 0);
    } catch (error) {
      console.error("Error fetching order income:", error);
    }
  };

  const fetchComprehensiveReport = async (month = selectedMonth) => {
    try {
      const response = await axios.get(`/finance/comprehensive?month=${month}`);
      setComprehensiveReport(response.data);
    } catch (error) {
      console.error("Error fetching comprehensive report:", error);
    }
  };

  const fetchBudgetStatus = async (month = selectedMonth) => {
    try {
      const response = await axios.get(`/finance/budget?month=${month}`);
      const hasConfiguredBudget = Number(response.data.budgetAmount || 0) > 0 || Number(response.data.targetProfit || 0) > 0;

      setBudgetForm({
        budgetAmount: response.data.budgetAmount ? String(response.data.budgetAmount) : "",
        targetProfit: response.data.targetProfit ? String(response.data.targetProfit) : "",
      });
      setBudgetConfigured(hasConfiguredBudget);
      setShowBudgetForm(!hasConfiguredBudget);
    } catch (error) {
      console.error("Error fetching budget status:", error);
      setBudgetConfigured(false);
      setShowBudgetForm(true);
    }
  };

  const handleBudgetSubmit = async (e) => {
    e.preventDefault();

    if (selectedMonth < getCurrentMonth()) {
      setBudgetMonthError("Past months are not allowed for budget tracking.");
      return;
    }

    const budgetAmount = parseFloat(budgetForm.budgetAmount || 0);
    const targetProfit = parseFloat(budgetForm.targetProfit || 0);

    if (Number.isNaN(budgetAmount) || budgetAmount < 0 || Number.isNaN(targetProfit) || targetProfit < 0) {
      alert("Please enter valid budget values");
      return;
    }

    setSavingBudget(true);
    try {
      await axios.put("/finance/budget", {
        month: selectedMonth,
        budgetAmount,
        targetProfit,
      });

      alert("✅ Monthly budget saved");
      await Promise.all([
        fetchComprehensiveReport(selectedMonth),
        fetchBudgetStatus(selectedMonth),
      ]);
      setBudgetConfigured(true);
      setShowBudgetForm(false);
    } catch (error) {
      const errorMsg = error.response?.data?.details || error.response?.data?.error || error.message || "Failed to save budget";
      alert(`❌ ${errorMsg}`);
    } finally {
      setSavingBudget(false);
    }
  };

  const handleBudgetMonthChange = (monthValue) => {
    if (monthValue < getCurrentMonth()) {
      setBudgetMonthError("Past months are not allowed for budget tracking.");
      return;
    }

    setBudgetMonthError("");
    setSelectedMonth(monthValue);
  };

  const handleDeleteBudget = async () => {
    if (selectedMonth < getCurrentMonth()) {
      setBudgetMonthError("Past months are not allowed for budget tracking.");
      return;
    }

    const confirmed = window.confirm(`Delete budget for ${selectedMonth}?`);
    if (!confirmed) {
      return;
    }

    setDeletingBudget(true);
    try {
      await axios.delete(`/finance/budget?month=${encodeURIComponent(selectedMonth)}`);
      alert("✅ Budget deleted successfully");
      setBudgetForm({ budgetAmount: "", targetProfit: "" });
      setBudgetConfigured(false);
      setShowBudgetForm(false);
      await Promise.all([
        fetchComprehensiveReport(selectedMonth),
        fetchBudgetStatus(selectedMonth),
      ]);
    } catch (error) {
      const backendMsg = error.response?.data?.error || error.response?.data?.message || "";

      // Fallback for older running backend builds where /finance/budget DELETE is not available.
      if (backendMsg === "Failed to delete entry" || error.response?.status === 500 || error.response?.status === 404) {
        try {
          await axios.put("/finance/budget", {
            month: selectedMonth,
            budgetAmount: 0,
            targetProfit: 0,
          });

          alert("✅ Budget cleared successfully");
          setBudgetForm({ budgetAmount: "", targetProfit: "" });
          setBudgetConfigured(false);
          setShowBudgetForm(false);
          await Promise.all([
            fetchComprehensiveReport(selectedMonth),
            fetchBudgetStatus(selectedMonth),
          ]);
          return;
        } catch (fallbackError) {
          const fallbackMsg = fallbackError.response?.data?.details || fallbackError.response?.data?.error || fallbackError.message || "Failed to clear budget";
          alert(`❌ ${fallbackMsg}`);
          return;
        }
      }

      const errorMsg = error.response?.data?.details || backendMsg || error.message || "Failed to delete budget";
      alert(`❌ ${errorMsg}`);
    } finally {
      setDeletingBudget(false);
    }
  };

  // ── CREATE OPERATION ──
  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = validateTransactionForm(form);
    if (!validation.ok) {
      alert(validation.message);
      return;
    }

    if (editId) {
      const confirmed = window.confirm("Are you sure you want to update this transaction?");
      if (!confirmed) {
        return;
      }
    }

    try {
      const { sanitized } = validation;
      const payload = {
        type: sanitized.type,
        amount: sanitized.amount,
        description: sanitized.description,
        category: sanitized.category,
        paymentMethod: sanitized.paymentMethod,
        paymentStatus: sanitized.paymentStatus,
        referenceId: form.referenceId,
        notes: sanitized.notes,
        date: new Date(`${sanitized.transactionDate}T12:00:00`).toISOString(),
      };
      console.log('[FINANCE SUBMIT]', editId ? 'Updating' : 'Creating', 'entry:', payload);
      
      let response;
      if (editId) {
        console.log(`[FINANCE SUBMIT] PUT request to /finance/${editId}`, payload);
        response = await axios.put(`/finance/${editId}`, payload);
        console.log('[FINANCE SUBMIT] Update response:', response.data);
        alert("✅ Entry updated successfully!");
      } else {
        console.log('[FINANCE SUBMIT] POST request to /finance', payload);
        response = await axios.post("/finance", payload);
        console.log('[FINANCE SUBMIT] Create response:', response.data);
        alert("✅ Entry created successfully!");
      }
      
      // Wait a moment for database to ensure the update
      await new Promise(resolve => setTimeout(resolve, 500));
      
      resetForm();
      await fetchEntries();
      fetchOrderIncome(selectedMonth);
      fetchComprehensiveReport(selectedMonth);
      fetchBudgetStatus(selectedMonth);
      setActiveTab("list");
      setShowAddTransactionModal(false);
    } catch (error) {
      console.error("[FINANCE SUBMIT] Error:", error.response?.data || error.message);
      const errorMessage = error.response?.data?.details || error.response?.data?.error || error.response?.data?.message || error.message || "Failed to save entry";
      alert(`❌ Error: ${errorMessage}`);
    }
  };

  // ── READ OPERATIONS ──
  const getCategories = () => {
    return CATEGORY_BY_TYPE[form.type] || [];
  };

  const handleDateRangeChange = (field, value) => {
    const today = getTodayDate();

    if (value && value > today) {
      setDateFilterError("Future dates are not allowed. Please select today or an earlier date.");
      return;
    }

    const nextRange = { ...dateRange, [field]: value };

    if (nextRange.from && nextRange.to && nextRange.from > nextRange.to) {
      setDateFilterError("Start date cannot be greater than end date");
      return;
    }

    setDateFilterError("");
    setDateRange(nextRange);
  };

  const clearAllFilters = () => {
    if (!window.confirm("Clear all filters?")) {
      return;
    }

    setFilterType("all");
    setFilterStatus("all");
    setDateRange({ from: "", to: "" });
    setDateFilterError("");
  };

  const handlePaymentStatusChange = (nextStatus) => {
    if (!PAYMENT_STATUSES.includes(nextStatus)) {
      return;
    }

    if (["Failed", "Cancelled"].includes(nextStatus) && form.paymentStatus !== nextStatus) {
      const confirmed = window.confirm(`Change status to ${nextStatus}?`);
      if (!confirmed) {
        return;
      }
    }

    setForm({ ...form, paymentStatus: nextStatus });
  };

  const formatFilterDate = (value) => {
    if (!value) {
      return "";
    }

    return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  // Filter entries
  const filtered = entries.filter(entry => {
    const typeMatch = filterType === "all" || entry.type === filterType;
    const statusMatch = filterStatus === "all" || (entry.paymentStatus || "Completed") === filterStatus;
    
    if (dateRange.from || dateRange.to) {
      const entryDate = new Date(entry.createdAt || entry.date);
      const fromDate = dateRange.from ? new Date(`${dateRange.from}T00:00:00`) : null;
      const toDate = dateRange.to ? new Date(`${dateRange.to}T23:59:59.999`) : null;
      
      if (fromDate && entryDate < fromDate) return false;
      if (toDate && entryDate > toDate) return false;
    }
    
    return typeMatch && statusMatch;
  });

  // Calculate totals
  const manualIncome = entries
    .filter(e => e.type === "Income")
    .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
  
  const totalIncome = orderIncome + manualIncome;
  
  const totalExpense = entries
    .filter(e => e.type === "Expense")
    .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
  
  const totalRefunds = entries
    .filter(e => e.type === "Refund")
    .reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
  
  const netProfit = totalIncome - totalExpense - totalRefunds;

  const reportPieData = [
    { name: "Income from Orders", value: Math.max(orderIncome, 0) },
    { name: "Manual Income", value: Math.max(manualIncome, 0) },
    { name: "Total Expenses", value: Math.max(totalExpense, 0) },
    { name: netProfit >= 0 ? "Net Profit" : "Net Loss", value: Math.abs(netProfit) },
  ];

  const monthlyIncome = comprehensiveReport?.totalIncome || 0;
  const monthlyExpense = comprehensiveReport?.totalExpenses || 0;
  const monthlyProfit = comprehensiveReport?.netProfit || 0;
  const monthlyBudgetTarget = parseFloat(budgetForm.budgetAmount || 0) || 0;
  const monthlyProfitTarget = parseFloat(budgetForm.targetProfit || 0) || 0;
  const isBudgetReached = monthlyBudgetTarget > 0 && monthlyIncome >= monthlyBudgetTarget;
  const isProfitTargetReached = monthlyProfitTarget > 0 && monthlyProfit >= monthlyProfitTarget;
  const amountNeededToReachBudget = Math.max(monthlyBudgetTarget - monthlyIncome, 0);
  const amountNeededToReachProfit = Math.max(monthlyProfitTarget - monthlyProfit, 0);
  const hasDateRangeError = Boolean(dateFilterError);

  const activeFilterTags = [];
  if (filterType !== "all") {
    activeFilterTags.push({
      key: "type",
      label: filterType,
      remove: () => setFilterType("all"),
    });
  }
  if (filterStatus !== "all") {
    activeFilterTags.push({
      key: "status",
      label: filterStatus,
      remove: () => setFilterStatus("all"),
    });
  }
  if (dateRange.from || dateRange.to) {
    const fromLabel = dateRange.from ? formatFilterDate(dateRange.from) : "Start";
    const toLabel = dateRange.to ? formatFilterDate(dateRange.to) : "Today";
    activeFilterTags.push({
      key: "dateRange",
      label: `${fromLabel} - ${toLabel}`,
      remove: () => {
        setDateRange({ from: "", to: "" });
        setDateFilterError("");
      },
    });
  }

  // Generate daily revenue report
  const getDailyRevenue = () => {
    const daily = {};
    entries.forEach(entry => {
      const date = new Date(entry.createdAt || entry.date).toLocaleDateString("en-LK");
      if (!daily[date]) daily[date] = { income: 0, expense: 0 };
      if (entry.type === "Income") daily[date].income += parseFloat(entry.amount) || 0;
      if (entry.type === "Expense") daily[date].expense += parseFloat(entry.amount) || 0;
    });
    return Object.entries(daily)
      .map(([date, data]) => ({ date, ...data, net: data.income - data.expense }))
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 30);
  };

  // Generate monthly revenue report
  const getMonthlyRevenue = () => {
    const monthly = {};
    entries.forEach(entry => {
      const month = new Date(entry.createdAt || entry.date).toLocaleDateString("en-LK", { year: "numeric", month: "2-digit" });
      if (!monthly[month]) monthly[month] = { income: 0, expense: 0 };
      if (entry.type === "Income") monthly[month].income += parseFloat(entry.amount) || 0;
      if (entry.type === "Expense") monthly[month].expense += parseFloat(entry.amount) || 0;
    });
    return Object.entries(monthly)
      .map(([month, data]) => ({ month, ...data, net: data.income - data.expense }))
      .sort((a, b) => new Date(b.month) - new Date(a.month))
      .slice(0, 12);
  };

  // Generate weekly revenue report
  const getWeeklyRevenue = () => {
    const weekly = {};

    const getWeekMeta = (rawDate) => {
      const date = new Date(rawDate);
      const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
      const dayNum = utcDate.getUTCDay() || 7;
      utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7);
      const weekLabel = `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
      return { key: weekLabel, year: utcDate.getUTCFullYear(), weekNo };
    };

    entries.forEach(entry => {
      const meta = getWeekMeta(entry.createdAt || entry.date);
      if (!weekly[meta.key]) {
        weekly[meta.key] = { income: 0, expense: 0, year: meta.year, weekNo: meta.weekNo };
      }
      if (entry.type === "Income") weekly[meta.key].income += parseFloat(entry.amount) || 0;
      if (entry.type === "Expense") weekly[meta.key].expense += parseFloat(entry.amount) || 0;
    });

    return Object.entries(weekly)
      .map(([week, data]) => ({ week, ...data, net: data.income - data.expense }))
      .sort((a, b) => (b.year - a.year) || (b.weekNo - a.weekNo))
      .slice(0, 12);
  };

  // ── UPDATE OPERATION ──
  const handleEdit = (entry) => {
    const safeType = TRANSACTION_TYPES.includes(entry.type) ? entry.type : "Income";
    const safeCategory = CATEGORY_BY_TYPE[safeType]?.includes(entry.category) ? entry.category : CATEGORY_BY_TYPE[safeType]?.[0] || "";
    const safePaymentMethod = PAYMENT_METHODS.includes(entry.paymentMethod) ? entry.paymentMethod : PAYMENT_METHODS[0];
    const safePaymentStatus = PAYMENT_STATUSES.includes(entry.paymentStatus) ? entry.paymentStatus : "Completed";

    setForm({
      type: safeType,
      amount: String(entry.amount ?? ""),
      description: String(entry.description || ""),
      category: safeCategory,
      transactionDate: new Date(entry.date || entry.createdAt || Date.now()).toISOString().slice(0, 10),
      paymentMethod: safePaymentMethod,
      paymentStatus: safePaymentStatus,
      referenceId: entry.referenceId || entry.reference || generateTransactionId(),
      notes: entry.notes || "",
    });
    setEditId(entry._id);
    setActiveTab("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleViewDetails = (entry) => {
    setSelectedEntry(entry);
    setShowViewModal(true);
  };

  const formatCurrency = (value) => `Rs ${Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const getInvoiceNumbers = (entry) => {
    const referenceId = entry.reference || entry.referenceId;
    return {
      referenceId,
      invoiceNo: `INV-${referenceId}`,
    };
  };

  const validStatuses = ["Completed", "Pending", "Failed", "Cancelled"];

  const validateReportEntry = (entry) => {
    const errors = [];
    const amount = parseFloat(entry.amount || 0);
    const referenceId = entry.reference || entry.referenceId;
    const txDate = new Date(entry.date || entry.createdAt || "");
    const createdDate = new Date(entry.createdAt || entry.date || "");

    if (!referenceId) errors.push("Reference ID is required");
    if (!(amount > 0)) errors.push("Amount must be greater than 0");
    if (!entry.description || !entry.description.trim()) errors.push("Description is required");
    if (!validStatuses.includes(entry.paymentStatus || "Completed")) errors.push("Status is invalid");
    if (Number.isNaN(txDate.getTime()) || Number.isNaN(createdDate.getTime())) errors.push("Date is invalid");

    return { isValid: errors.length === 0, errors };
  };

  const getSourceLabelAndValue = (entry) => {
    if (entry.type === "Income") {
      return {
        label: "Customer / Order",
        value: `${entry.customerName || "Customer N/A"}${entry.orderId ? ` | Order: ${entry.orderId}` : ""}`,
      };
    }

    if (entry.type === "Expense") {
      return {
        label: "Paid To",
        value: entry.paidTo || entry.vendorName || entry.employeeName || "Vendor/Employee N/A",
      };
    }

    if (entry.type === "Refund") {
      return {
        label: "Refund Source",
        value: `${entry.customerName || "Customer N/A"}${entry.orderId ? ` | Order: ${entry.orderId}` : ""}`,
      };
    }

    return {
      label: "Source",
      value: entry.source || "N/A",
    };
  };

  const validateInvoiceData = (entry) => {
    const errors = [];
    const validStatuses = ["Completed", "Pending", "Failed", "Cancelled"];
    const amount = parseFloat(entry.amount || 0);
    const date = new Date(entry.createdAt || entry.date || "");
    const referenceId = entry.reference || entry.referenceId;

    if (!referenceId) errors.push("Reference ID is required");
    if (!(amount > 0)) errors.push("Amount must be greater than 0");
    if (!entry.description || !entry.description.trim()) errors.push("Description is required");
    if (!validStatuses.includes(entry.paymentStatus || "Completed")) errors.push("Status is invalid");
    if (Number.isNaN(date.getTime())) errors.push("Transaction date is invalid");

    const duplicates = entries.filter((item) => (item.reference || item.referenceId) === referenceId);
    if (duplicates.length > 1) errors.push("Reference ID must be unique");

    return {
      isValid: errors.length === 0,
      errors,
      amount,
      date,
      referenceId,
    };
  };

  const loadLogoDataUrl = () => new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(null);
    img.src = `${window.location.origin}/logo192.png`;
  });

  const openInvoicePreview = (entry) => {
    setSelectedEntry(entry);
    setInvoicePreviewOpen(true);
  };

  const getStatusTheme = (status) => {
    if (status === "Completed") return { bg: [220, 252, 231], text: [21, 128, 61], border: [134, 239, 172] };
    if (status === "Pending") return { bg: [255, 237, 213], text: [194, 65, 12], border: [253, 186, 116] };
    if (status === "Cancelled") return { bg: [229, 231, 235], text: [55, 65, 81], border: [156, 163, 175] };
    return { bg: [254, 226, 226], text: [185, 28, 28], border: [252, 165, 165] };
  };

  const downloadTransactionInvoice = async (entry) => {
    if (!user || user.email !== "admin@swag.com") {
      alert("Only admin can download invoice");
      return;
    }

    const validation = validateInvoiceData(entry);
    if (!validation.isValid) {
      alert(`Invoice cannot be generated:\n- ${validation.errors.join("\n- ")}`);
      return;
    }

    setInvoiceGeneratingId(entry._id);
    try {
      const doc = new jsPDF("p", "mm", "a4");
      const issueDate = new Date();
      const transactionDate = validation.date;
      const { referenceId, invoiceNo } = getInvoiceNumbers(entry);
      const safeReference = String(referenceId).replace(/[^A-Za-z0-9-_]/g, "_");
      const amount = validation.amount;
      const tax = Number(entry.tax || 0);
      const discount = Number(entry.discount || 0);
      const subtotal = amount;
      const finalTotal = subtotal + tax - discount;
      const sourceInfo = getSourceLabelAndValue(entry);
      const status = entry.paymentStatus || "Completed";
      const statusTheme = getStatusTheme(status);

      const pageWidth = doc.internal.pageSize.getWidth();
      const rightEdge = pageWidth - 14;
      const contentWidth = pageWidth - 28;
      const marginX = 14;
      const primary = [130, 9, 200];
      const secondary = [73, 90, 255];
      const darkText = [30, 41, 59];
      const muted = [100, 116, 139];

      const rightText = (text, x, y) => {
        doc.text(text, x - doc.getTextWidth(text), y);
      };

      const kvRow = (label, value, x, y, valueX) => {
        doc.setFont("helvetica", "bold");
        doc.text(label, x, y);
        doc.setFont("helvetica", "normal");
        const valueLines = doc.splitTextToSize(String(value || "-"), Math.max(35, valueX - x - 20));
        doc.text(valueLines, valueX, y);
      };

      // Header bands
      doc.setFillColor(...primary);
      doc.rect(0, 0, pageWidth, 30, "F");
      doc.setFillColor(...secondary);
      doc.rect(0, 30, pageWidth, 8, "F");

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.text("SWAG", marginX, 14);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text("Professional Transaction Invoice", marginX, 20);
      doc.text("167/A,galle road,kollupitya,colombo", marginX, 25);
      doc.text("swag@gmail.com | +94703374433", marginX, 29);

      // Quick invoice id area on header right
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      rightText("INVOICE", rightEdge, 12);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.8);
      rightText(invoiceNo, rightEdge, 18);
      rightText(`Ref: ${referenceId}`, rightEdge, 23);
      rightText(issueDate.toLocaleDateString("en-LK"), rightEdge, 28);

      // Information card
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(marginX, 44, contentWidth, 50, 2.5, 2.5, "F");
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(marginX, 44, contentWidth, 50, 2.5, 2.5);
      doc.setTextColor(...darkText);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.6);
      doc.text("Invoice Information", marginX + 3, 51);
      doc.setFontSize(9.4);
      kvRow("Invoice Number:", invoiceNo, marginX + 3, 58, marginX + 31);
      kvRow("Reference ID:", referenceId, marginX + 3, 64, marginX + 31);
      kvRow("Issue Date:", issueDate.toLocaleDateString("en-LK"), marginX + 3, 70, marginX + 31);
      kvRow("Issue Time:", issueDate.toLocaleTimeString("en-LK"), marginX + 3, 76, marginX + 31);
      kvRow("Transaction Date:", transactionDate.toLocaleDateString("en-LK"), marginX + 93, 58, marginX + 124);
      kvRow(`${sourceInfo.label}:`, sourceInfo.value, marginX + 93, 64, marginX + 124);

      doc.setFillColor(...statusTheme.bg);
      doc.setDrawColor(...statusTheme.border);
      doc.roundedRect(marginX + 125, 72, 59, 13, 2, 2, "FD");
      doc.setTextColor(...statusTheme.text);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.8);
      doc.text(`Payment Status: ${status}`, marginX + 129, 80.2);

      // Amount highlight
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(134, 239, 172);
      doc.roundedRect(marginX, 100, contentWidth, 16, 2, 2, "FD");
      doc.setTextColor(22, 101, 52);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.text("Total Amount", marginX + 4, 109.2);
      doc.setFontSize(14.5);
      rightText(formatCurrency(finalTotal), rightEdge - 4, 110.2);

      // Transaction detail card
      doc.setTextColor(...darkText);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.8);
      doc.text("Transaction Details", marginX, 126);
      doc.setFillColor(250, 250, 252);
      doc.roundedRect(marginX, 129, contentWidth, 56, 2, 2, "F");
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(marginX, 129, contentWidth, 56, 2, 2);

      doc.setFontSize(8.8);
      doc.setFont("helvetica", "bold");
      doc.text("Type", marginX + 3, 136);
      doc.text("Category", marginX + 27, 136);
      doc.text("Method", marginX + 58, 136);
      doc.text("Status", marginX + 88, 136);
      doc.text("Description", marginX + 116, 136);
      doc.setDrawColor(229, 231, 235);
      doc.line(marginX + 2, 138.5, rightEdge - 2, 138.5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(entry.type || "N/A", marginX + 3, 145);
      doc.text(entry.category || "Other", marginX + 27, 145);
      doc.text(doc.splitTextToSize(entry.paymentMethod || "N/A", 26), marginX + 58, 145);
      doc.text(status, marginX + 88, 145);
      doc.text(doc.splitTextToSize(entry.description || "-", 66).slice(0, 3), marginX + 116, 143.8);

      doc.setFont("helvetica", "bold");
      doc.text("Notes", marginX + 3, 162);
      doc.setFont("helvetica", "normal");
      doc.text(doc.splitTextToSize(entry.notes || "-", contentWidth - 8).slice(0, 2), marginX + 3, 167);

      // Financial summary card
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.8);
      doc.text("Financial Summary", marginX, 194);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(marginX, 197, 94, 40, 2, 2, "F");
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(marginX, 197, 94, 40, 2, 2);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(`Subtotal: ${formatCurrency(subtotal)}`, marginX + 4, 207);
      doc.text(`Tax: ${formatCurrency(tax)}`, marginX + 4, 214);
      doc.text(`Discount: ${formatCurrency(discount)}`, marginX + 4, 221);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.2);
      doc.text(`Final Total: ${formatCurrency(finalTotal)}`, marginX + 4, 230);

      // Footer block and signature lines
      doc.setTextColor(...muted);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.2);
      doc.text("This is a system-generated invoice", marginX + 100, 206);
      doc.text("For support: SWAG Admin Finance Team", marginX + 100, 212);
      doc.text("Contact: swag@gmail.com | +94703374433", marginX + 100, 218);

      doc.setDrawColor(148, 163, 184);
      doc.line(marginX + 2, 265, marginX + 72, 265);
      doc.line(marginX + 108, 265, marginX + 184, 265);
      doc.setTextColor(...darkText);
      doc.setFontSize(9.4);
      doc.text("Authorized Signature", marginX + 2, 270);
      doc.text("System Validation / Digital Stamp", marginX + 108, 270);

      doc.save(`SWAG_Invoice_${safeReference}.pdf`);
      alert("Invoice downloaded successfully");
      setInvoicePreviewOpen(false);
    } catch (error) {
      console.error("Invoice generation failed:", error);
      alert("Failed to generate invoice PDF");
    } finally {
      setInvoiceGeneratingId(null);
    }
  };

  // ── DELETE OPERATION ──
  const handleDeleteClick = (id) => {
    setDeleteId(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;

    if (!/^[a-f\d]{24}$/i.test(String(deleteId))) {
      alert("Invalid transaction identifier");
      setShowDeleteModal(false);
      setDeleteId(null);
      return;
    }

    try {
      await axios.delete(`/finance/${deleteId}`);
      setShowDeleteModal(false);
      setDeleteId(null);
      fetchEntries();
      alert("✅ Entry deleted successfully!");
    } catch (error) {
      console.error("Error deleting entry:", error);
      alert("❌ Failed to delete entry");
    }
  };

  // Reset form
  const resetForm = () => {
    setForm({
      type: "Income",
      amount: "",
      description: "",
      category: CATEGORY_BY_TYPE.Income[0],
      transactionDate: getTodayDate(),
      paymentMethod: PAYMENT_METHODS[0],
      paymentStatus: "Completed",
      referenceId: generateTransactionId(),
      notes: ""
    });
    setEditId(null);
  };

  // Download report as CSV
  const downloadReport = async () => {
    if (!user || user.email !== "admin@swag.com") {
      alert("Only authorized admin users can export reports");
      return;
    }

    if (reportGenerating) {
      return;
    }

    if (!["daily", "weekly", "monthly"].includes(reportPeriod)) {
      alert("Invalid report period selected");
      setReportPeriod("monthly");
      return;
    }

    if (dateFilterError) {
      alert("Please fix date range filter errors before export");
      return;
    }

    if (!filtered.length) {
      alert("No finance data available to export");
      return;
    }

    const invalidRows = [];
    filtered.forEach((entry, index) => {
      const validation = validateReportEntry(entry);
      if (!validation.isValid) {
        invalidRows.push(`Row ${index + 1}: ${validation.errors.join(", ")}`);
      }
    });

    if (invalidRows.length) {
      alert(`Report export failed due to invalid data:\n${invalidRows.slice(0, 5).join("\n")}`);
      return;
    }

    setReportGenerating(true);
    try {
      const doc = new jsPDF("p", "mm", "a4");
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 10;
      const today = new Date();
      const fileDate = today.toISOString().split("T")[0];

      const primary = [12, 22, 50];
      const secondary = [22, 42, 84];
      const darkText = [31, 41, 55];
      const mutedText = [100, 116, 139];

      const drawCoverHeader = () => {
        doc.setFillColor(...primary);
        doc.rect(0, 0, pageWidth, 24, "F");
        doc.setFillColor(...secondary);
        doc.rect(0, 24, pageWidth, 6, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.text("SWAG CLOTHING", margin + 12, 10.5);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.2);
        doc.text("Premium Finance Management Report", margin + 12, 15.2);
        doc.text("Internal admin export with transaction and summary details", margin + 12, 19.5);

        doc.setDrawColor(77, 208, 225);
        doc.setTextColor(77, 208, 225);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.text("◎", margin, 12.6);

        doc.setTextColor(...darkText);
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin, 34, pageWidth - margin * 2, 22, 2, 2, "F");
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, 34, pageWidth - margin * 2, 22, 2, 2);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.4);
        doc.text("Address: 167/A,galle road,kollupitya,colombo", margin + 3, 41.5);
        doc.text("Email: swag@gmail.com  |  Phone: +94703374433", margin + 3, 47.5);
        doc.text(`Generated: ${today.toLocaleDateString("en-LK")} ${today.toLocaleTimeString("en-LK")}`, pageWidth - 83, 41.5);
        doc.text(`Generated by: ${user?.email || "Admin"}`, pageWidth - 83, 47.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...darkText);
        doc.text("FULL FINANCE REPORT", margin, 63.5);
      };

      const drawSummary = () => {
        const cards = [
          { label: "Total Income", value: totalIncome, color: [220, 252, 231], text: [22, 101, 52] },
          { label: "Total Expense", value: totalExpense, color: [254, 226, 226], text: [153, 27, 27] },
          { label: "Total Refunds", value: totalRefunds, color: [255, 237, 213], text: [194, 65, 12] },
          { label: "Net Profit", value: netProfit, color: [237, 233, 254], text: [91, 33, 182] },
        ];
        const cardY = 67;
        const gap = 4;
        const cardW = (pageWidth - margin * 2 - gap * 3) / 4;

        cards.forEach((card, i) => {
          const x = margin + i * (cardW + gap);
          doc.setFillColor(...card.color);
          doc.roundedRect(x, cardY, cardW, 22, 2, 2, "F");
          doc.setDrawColor(226, 232, 240);
          doc.roundedRect(x, cardY, cardW, 22, 2, 2);
          doc.setTextColor(...darkText);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.1);
          doc.text(card.label, x + 2.5, cardY + 6);
          doc.setTextColor(...card.text);
          doc.setFontSize(9.8);
          doc.text(formatCurrency(card.value), x + 2.5, cardY + 15);
        });
      };

      const columns = [
        { key: "type", label: "Type", width: 14 },
        { key: "category", label: "Category", width: 16 },
        { key: "amount", label: "Amount", width: 20 },
        { key: "description", label: "Description", width: 30 },
        { key: "method", label: "Method", width: 18 },
        { key: "status", label: "Status", width: 14 },
        { key: "reference", label: "Ref ID", width: 24 },
        { key: "txDate", label: "Tx Date", width: 16 },
        { key: "created", label: "Created", width: 16 },
        { key: "notes", label: "Notes", width: 18 },
      ];

      const drawTableHeader = (y) => {
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, pageWidth - margin * 2, 8, "F");
        doc.setDrawColor(203, 213, 225);
        doc.rect(margin, y, pageWidth - margin * 2, 8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...darkText);
        doc.setFontSize(8.2);

        let x = margin + 1;
        columns.forEach((col) => {
          doc.text(col.label, x, y + 5.3);
          x += col.width;
        });
      };

      const drawPageTop = () => {
        doc.setFillColor(...primary);
        doc.rect(0, 0, pageWidth, 12, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text("SWAG CLOTHING - Finance Report", margin, 7.8);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(today.toLocaleDateString("en-LK"), pageWidth - 30, 7.8);
      };

      drawCoverHeader();
      drawSummary();

      doc.setTextColor(...darkText);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.text("Transaction Details", margin, 95);

      let y = 99;
      drawTableHeader(y);
      y += 8;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.8);

      filtered.forEach((entry) => {
        const rowValues = {
          type: entry.type || "N/A",
          category: entry.category || "Other",
          amount: formatCurrency(entry.amount || 0),
          description: entry.description || "-",
          method: entry.paymentMethod || "-",
          status: entry.paymentStatus || "Completed",
          reference: entry.reference || entry.referenceId || "-",
          txDate: new Date(entry.date || entry.createdAt).toLocaleDateString("en-LK"),
          created: new Date(entry.createdAt || entry.date).toLocaleDateString("en-LK"),
          notes: entry.notes || "-",
        };

        const wrapped = columns.map((col) => doc.splitTextToSize(String(rowValues[col.key]), col.width - 2));
        const maxLines = Math.max(...wrapped.map((lines) => lines.length), 1);
        const rowHeight = maxLines * 3.7 + 2.8;

        if (y + rowHeight > pageHeight - 20) {
          doc.addPage();
          drawPageTop();
          y = 18;
          drawTableHeader(y);
          y += 8;
        }

        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, pageWidth - margin * 2, rowHeight);

        let x = margin + 1;
        wrapped.forEach((lines, idx) => {
          doc.text(lines, x, y + 3.8);
          x += columns[idx].width;
        });

        y += rowHeight;
      });

      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
        doc.setTextColor(...mutedText);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.text("This is a system-generated finance report by SWAG", margin, pageHeight - 7.8);
        doc.text("For support: SWAG Admin Team", margin + 80, pageHeight - 7.8);
        doc.text(`Page ${page} of ${pageCount}`, pageWidth - 24, pageHeight - 7.8);
      }

      doc.save(`SWAG_Finance_Report_${fileDate}.pdf`);
      alert("Finance report PDF downloaded successfully");
    } catch (error) {
      console.error("Finance report PDF generation failed:", error);
      alert("Failed to generate finance report PDF");
    } finally {
      setReportGenerating(false);
    }
  };

  return (
    <div className="finance-section">
      <div className="section-header">
        <h2>💰 Finance Management</h2>
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={() => {
              resetForm();
              setShowAddTransactionModal(true);
            }}
            className="add-transaction-btn"
            title="Add Transaction"
          >
            <FiPlus /> Add Transaction
          </button>
          <button onClick={downloadReport} className="download-btn" title="Export PDF Report" disabled={reportGenerating}>
            <FiDownload /> {reportGenerating ? "Generating PDF..." : "Export"}
          </button>
          <button onClick={() => { fetchEntries(); fetchOrderIncome(selectedMonth); fetchComprehensiveReport(selectedMonth); fetchBudgetStatus(selectedMonth); }} className="refresh-btn" title="Refresh data">
            <FiRefreshCw /> Refresh
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="finance-summary">
        <div className="summary-card income">
          <div className="card-header"><FiTrendingUp /> Total Income</div>
          <div className="card-amount">Rs {totalIncome.toFixed(2)}</div>
        </div>
        <div className="summary-card expense">
          <div className="card-header"><FiTrendingDown /> Total Expense</div>
          <div className="card-amount">Rs {totalExpense.toFixed(2)}</div>
        </div>
        <div className="summary-card refund">
          <div className="card-header"><FiX /> Total Refunds</div>
          <div className="card-amount">Rs {totalRefunds.toFixed(2)}</div>
        </div>
        <div className="summary-card profit">
          <div className="card-header">💼 Net Profit</div>
          <div className="card-amount" style={{ color: netProfit >= 0 ? "#22c55e" : "#ef4444" }}>
            Rs {netProfit.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="budget-tracker">
        <div className="budget-header">
          <div>
            <h3>Monthly Budget Tracker</h3>
            <p>Set month-wise target and check whether the budget is reached.</p>
          </div>
          <div className="budget-month-picker">
            <label htmlFor="budgetMonth">Month</label>
            <input
              id="budgetMonth"
              type="month"
              value={selectedMonth}
              min={getCurrentMonth()}
              onChange={(e) => handleBudgetMonthChange(e.target.value)}
            />
          </div>
        </div>

        {budgetMonthError && <div className="budget-status pending">{budgetMonthError}</div>}

        {!showBudgetForm && !budgetConfigured && (
          <div className="budget-action-row">
            <button type="button" className="submit-btn budget-save-btn" onClick={() => setShowBudgetForm(true)}>
              SET BUDGET
            </button>
          </div>
        )}

        {!showBudgetForm && budgetConfigured && (
          <>
            <div className="budget-targets-readonly">
              <div className="budget-metric-card">
                <span>Saved Budget Target</span>
                <strong>Rs {monthlyBudgetTarget.toFixed(2)}</strong>
              </div>
              <div className="budget-metric-card">
                <span>Saved Profit Target</span>
                <strong>Rs {monthlyProfitTarget.toFixed(2)}</strong>
              </div>
              <div className="budget-metric-card">
                <span>Actions</span>
                <div className="budget-inline-actions">
                  <button type="button" className="submit-btn budget-edit-btn" onClick={() => setShowBudgetForm(true)}>
                    <FiEdit /> Edit Budget
                  </button>
                  <button type="button" className="cancel-btn budget-delete-btn" onClick={handleDeleteBudget} disabled={deletingBudget}>
                    <FiTrash2 /> {deletingBudget ? "Deleting..." : "Delete Budget"}
                  </button>
                </div>
              </div>
            </div>

            <div className="budget-metrics">
              <div className="budget-metric-card">
                <span>Selected Month Income</span>
                <strong>Rs {monthlyIncome.toFixed(2)}</strong>
              </div>
              <div className="budget-metric-card">
                <span>Selected Month Outcome</span>
                <strong>Rs {monthlyExpense.toFixed(2)}</strong>
              </div>
              <div className="budget-metric-card">
                <span>Selected Month Profit</span>
                <strong>Rs {monthlyProfit.toFixed(2)}</strong>
              </div>
            </div>

            <div className={`budget-status ${isBudgetReached ? "success" : "pending"}`}>
              {isBudgetReached
                ? "Budget reached successfully"
                : `Need Rs ${amountNeededToReachBudget.toFixed(2)} amount to reach budget`}
            </div>

            <div className={`budget-status ${isProfitTargetReached ? "success" : "pending"}`}>
              {isProfitTargetReached
                ? "Profit target reached successfully"
                : `Need Rs ${amountNeededToReachProfit.toFixed(2)} amount to reach profit target`}
            </div>
          </>
        )}

        {showBudgetForm && (
          <form className="budget-form" onSubmit={handleBudgetSubmit}>
            <div className="form-group">
              <label>Budget Target (Rs)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={budgetForm.budgetAmount}
                onChange={(e) => setBudgetForm({ ...budgetForm, budgetAmount: e.target.value })}
                placeholder="Enter monthly budget target"
              />
            </div>
            <div className="form-group">
              <label>Profit Target (Rs)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={budgetForm.targetProfit}
                onChange={(e) => setBudgetForm({ ...budgetForm, targetProfit: e.target.value })}
                placeholder="Enter monthly profit target"
              />
            </div>
            <div className="budget-form-actions">
              <button type="submit" className="submit-btn budget-save-btn" disabled={savingBudget}>
                {savingBudget ? "Saving..." : budgetConfigured ? "Update Budget" : "Save Budget"}
              </button>
              {budgetConfigured && (
                <button type="button" className="cancel-btn" onClick={() => setShowBudgetForm(false)}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Tabs */}
      <div className="finance-tabs">
        <button className={`tab-btn ${activeTab === "list" ? "active" : ""}`} onClick={() => setActiveTab("list")}>
          Transaction List
        </button>
        <button className={`tab-btn ${activeTab === "form" ? "active" : ""}`} onClick={() => { setActiveTab("form"); resetForm(); }}>
          <FiPlus /> Add Transaction
        </button>
        <button className={`tab-btn ${activeTab === "reports" ? "active" : ""}`} onClick={() => setActiveTab("reports")}>
          📊 Reports
        </button>
        <button className={`tab-btn int-tab-btn ${activeTab === "intelligence" ? "active" : ""}`} onClick={() => setActiveTab("intelligence")}>
          <FiZap /> Intelligence
        </button>
        <button className={`tab-btn ${activeTab === "audit" ? "active" : ""}`} onClick={() => setActiveTab("audit")}>
          <FiShield /> Audit Trail
        </button>
      </div>

      <div className="finance-content">
        {/* ── CREATE FORM ── */}
        {activeTab === "form" && (
          <div className="finance-form">
            <h3>{editId ? "✏️ Edit Transaction" : "➕ Create New Transaction"}</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Transaction Type *</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, category: "" })} required>
                    {TRANSACTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Category *</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>
                    <option value="">Select Category</option>
                    {getCategories().map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Amount (LKR) *</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    step="0.01"
                    min="0.01"
                    max={MAX_TRANSACTION_AMOUNT}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Payment Method *</label>
                  <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} required>
                    {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Payment Status *</label>
                  <select className={`status-select ${(form.paymentStatus || "completed").toLowerCase()}`} value={form.paymentStatus} onChange={(e) => handlePaymentStatusChange(e.target.value)} required>
                    {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Transaction Date *</label>
                  <input
                    type="date"
                    value={form.transactionDate || getTodayDate()}
                    min={getMinimumTransactionDate()}
                    max={getTodayDate()}
                    onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Reference ID {!editId && <span style={{ fontSize: '12px', color: '#666', fontWeight: 'normal' }}>(Auto-generated)</span>}</label>
                  <input
                    type="text"
                    value={form.referenceId}
                    placeholder="Auto-generated transaction ID"
                    readOnly
                    style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                  />
                </div>
              </div>

              <div className="form-group full">
                <label>Description *</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief description of the transaction"
                  minLength={MIN_DESCRIPTION_LENGTH}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  required
                />
                <small>{(form.description || "").length}/{MAX_DESCRIPTION_LENGTH}</small>
              </div>

              <div className="form-group full">
                <label>Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Additional notes (optional)"
                  rows="3"
                  maxLength={MAX_NOTES_LENGTH}
                />
                <small>{(form.notes || "").length}/{MAX_NOTES_LENGTH}</small>
              </div>

              <div className="form-actions">
                <button type="submit" className="submit-btn">
                  <FiPlus /> {editId ? "Update Transaction" : "Create Transaction"}
                </button>
                {editId && (
                  <button type="button" className="cancel-btn" onClick={() => { setActiveTab("list"); resetForm(); }}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* ── READ: TRANSACTION LIST ── */}
        {activeTab === "list" && (
          <div className="finance-list">
            <div className="list-header">
              <h3>📋 Transaction History</h3>
              <div className="filters-card">
                <div className="filters-card-title">Filter Transactions</div>
                <div className="filters">
                  <div className="filter-field select-field">
                    <label htmlFor="transaction-type-filter">Transaction Type</label>
                    <select id="transaction-type-filter" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                      <option value="all">All Types</option>
                      {TRANSACTION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <FiChevronDown className="field-icon-right" />
                  </div>

                  <div className="filter-field select-field">
                    <label htmlFor="transaction-status-filter">Status</label>
                    <select id="transaction-status-filter" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                      <option value="all">All Status</option>
                      {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <FiChevronDown className="field-icon-right" />
                  </div>

                  <div className={`filter-field date-range-field ${hasDateRangeError ? "invalid" : ""}`}>
                    <label>Date Range</label>
                    <div className="date-range-inputs">
                      <div className="date-input-wrap">
                        <FiCalendar className="field-icon-left" />
                        <input
                          id="finance-date-from"
                          type="date"
                          value={dateRange.from}
                          max={getTodayDate()}
                          onChange={(e) => handleDateRangeChange("from", e.target.value)}
                        />
                      </div>
                      <span className="date-range-separator">to</span>
                      <div className="date-input-wrap">
                        <FiCalendar className="field-icon-left" />
                        <input
                          id="finance-date-to"
                          type="date"
                          value={dateRange.to}
                          max={getTodayDate()}
                          min={dateRange.from || undefined}
                          onChange={(e) => handleDateRangeChange("to", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="filter-field clear-filter-wrap">
                    <label>&nbsp;</label>
                    <button className="clear-filters-btn" onClick={clearAllFilters}>
                      <FiRotateCcw /> Clear Filters
                    </button>
                  </div>
                </div>

                {activeFilterTags.length > 0 && (
                  <div className="active-filter-tags">
                    {activeFilterTags.map((tag) => (
                      <button key={tag.key} type="button" className="filter-tag" onClick={tag.remove}>
                        <span>{tag.label}</span>
                        <FiX size={14} />
                      </button>
                    ))}
                  </div>
                )}

                {dateFilterError && <p className="date-filter-error">{dateFilterError}</p>}
              </div>
            </div>

            {loading ? (
              <div className="loading">⏳ Loading transactions...</div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <FiInbox size={34} />
                <h4>No transactions found</h4>
                <p>Try changing your filters to see records.</p>
                {activeFilterTags.length > 0 && (
                  <button className="clear-filters-btn" onClick={clearAllFilters}>
                    <FiRotateCcw /> Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="table-responsive">
                <table className="entries-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th>Description</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Reference</th>
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(entry => (
                      <tr key={entry._id} className={`row-${entry.type?.toLowerCase() || 'default'}`}>
                        <td className={`type-badge ${entry.type?.toLowerCase() || 'default'}`}>{entry.type || 'N/A'}</td>
                        <td>{entry.category || 'Other'}</td>
                        <td className="amount">Rs {parseFloat(entry.amount || 0).toFixed(2)}</td>
                        <td className="description">{entry.description || '-'}</td>
                        <td>{entry.paymentMethod || '-'}</td>
                        <td>
                          <span className={`status-badge ${(entry.paymentStatus || 'Completed').toLowerCase()}`}>
                            {entry.paymentStatus || "Completed"}
                          </span>
                        </td>
                        <td className="reference">{entry.reference || entry.referenceId || "—"}</td>
                        <td>{new Date(entry.createdAt || entry.date).toLocaleDateString("en-LK")}</td>
                        <td className="actions">
                          <button className="view-btn" onClick={() => handleViewDetails(entry)} title="View">
                            <FiEye /> View
                          </button>
                          <button className="invoice-btn" onClick={() => openInvoicePreview(entry)} title="View Invoice">
                            <FiDownload />
                          </button>
                          <button className="edit-btn" onClick={() => handleEdit(entry)} title="Edit">
                            <FiEdit /> Edit
                          </button>
                          <button className="delete-btn" onClick={() => handleDeleteClick(entry._id)} title="Delete">
                            <FiTrash2 /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
            )}
          </div>
        )}

        {/* ── READ: REPORTS ── */}
        {activeTab === "reports" && (
          <div className="finance-reports">
            <h3>📊 Financial Reports</h3>
            
            {/* Comprehensive Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '20px' }}>
              <div style={{ padding: '15px', backgroundColor: '#e8f5e9', borderRadius: '8px' }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>Income from Orders</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#2e7d32' }}>Rs {orderIncome.toFixed(2)}</div>
              </div>
              <div style={{ padding: '15px', backgroundColor: '#e3f2fd', borderRadius: '8px' }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>Manual Income</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#1976d2' }}>Rs {manualIncome.toFixed(2)}</div>
              </div>
              <div style={{ padding: '15px', backgroundColor: '#fff3e0', borderRadius: '8px' }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>Total Expenses</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#f57c00' }}>Rs {totalExpense.toFixed(2)}</div>
              </div>
              <div style={{ padding: '15px', backgroundColor: '#f3e5f5', borderRadius: '8px' }}>
                <div style={{ fontSize: '12px', color: '#666', marginBottom: '5px' }}>Net Profit</div>
                <div style={{ fontSize: '18px', fontWeight: 'bold', color: netProfit >= 0 ? '#2e7d32' : '#c62828' }}>
                  Rs {netProfit.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="report-options">
              <button 
                className={`report-btn ${reportPeriod === "daily" ? "active" : ""}`}
                onClick={() => setReportPeriod("daily")}
              >
                📅 Daily Revenue
              </button>
              <button 
                className={`report-btn ${reportPeriod === "weekly" ? "active" : ""}`}
                onClick={() => setReportPeriod("weekly")}
              >
                🗓️ Weekly Revenue
              </button>
              <button 
                className={`report-btn ${reportPeriod === "monthly" ? "active" : ""}`}
                onClick={() => setReportPeriod("monthly")}
              >
                📆 Monthly Revenue
              </button>
            </div>

            <div className="report-content">
              {reportPeriod === "daily" && (
                <div className="report-table">
                  <h4>Last 30 Days Revenue Report</h4>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Income</th>
                        <th>Expense</th>
                        <th>Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getDailyRevenue().map((row, i) => (
                        <tr key={i}>
                          <td>{row.date}</td>
                          <td className="income">Rs {row.income.toFixed(2)}</td>
                          <td className="expense">Rs {row.expense.toFixed(2)}</td>
                          <td className={row.net >= 0 ? "profit" : "loss"}>Rs {row.net.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportPeriod === "monthly" && (
                <div className="report-table">
                  <h4>Last 12 Months Revenue Report</h4>
                  <table>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Income</th>
                        <th>Expense</th>
                        <th>Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getMonthlyRevenue().map((row, i) => (
                        <tr key={i}>
                          <td>{row.month}</td>
                          <td className="income">Rs {row.income.toFixed(2)}</td>
                          <td className="expense">Rs {row.expense.toFixed(2)}</td>
                          <td className={row.net >= 0 ? "profit" : "loss"}>Rs {row.net.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reportPeriod === "weekly" && (
                <div className="report-table">
                  <h4>Last 12 Weeks Revenue Report</h4>
                  <table>
                    <thead>
                      <tr>
                        <th>Week</th>
                        <th>Income</th>
                        <th>Expense</th>
                        <th>Net</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getWeeklyRevenue().map((row, i) => (
                        <tr key={i}>
                          <td>{row.week}</td>
                          <td className="income">Rs {row.income.toFixed(2)}</td>
                          <td className="expense">Rs {row.expense.toFixed(2)}</td>
                          <td className={row.net >= 0 ? "profit" : "loss"}>Rs {row.net.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="report-pie-section">
              <h4>Income & Expense Distribution</h4>
              <div className="report-pie-wrap">
                <ResponsiveContainer width="100%" height={320}>
                  <PieChart>
                    <Pie
                      data={reportPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={105}
                      paddingAngle={2}
                    >
                      {reportPieData.map((entry, index) => (
                        <Cell key={`cell-${entry.name}`} fill={REPORT_PIE_COLORS[index % REPORT_PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `Rs ${Number(value).toFixed(2)}`} />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* ── INTELLIGENCE TAB ── */}
        {activeTab === "intelligence" && (
          <div className="int-panel">
            {/* Period Filter */}
            <div className="int-period-bar">
              {INT_PERIODS.map((p) => (
                <button key={p.value} className={`int-period-btn ${intPeriod === p.value ? "active" : ""}`} onClick={() => setIntPeriod(p.value)}>{p.label}</button>
              ))}
              {intPeriod === "custom" && (
                <div className="int-custom-range">
                  <input type="date" value={intCustomStart} onChange={(e) => setIntCustomStart(e.target.value)} max={intCustomEnd || new Date().toISOString().slice(0,10)} />
                  <span>to</span>
                  <input type="date" value={intCustomEnd} onChange={(e) => setIntCustomEnd(e.target.value)} min={intCustomStart} max={new Date().toISOString().slice(0,10)} />
                </div>
              )}
              <button className="int-refresh-btn" onClick={() => fetchIntelligence(intPeriod, intCustomStart, intCustomEnd)} title="Refresh"><FiRefreshCw /></button>
            </div>

            {/* Budget Alert */}
            {intBudgetAlert && intBudgetAlert.budgetAmount > 0 && (() => {
              const { level, usedPercent, remaining, budgetAmount, totalExpenses, overspent } = intBudgetAlert;
              const cfg = {
                exceeded: { cls: "int-alert-exceeded", icon: <FiAlertTriangle />, text: `Budget EXCEEDED! Overspent by ${fmtInt(overspent)}` },
                warning:  { cls: "int-alert-warning",  icon: <FiAlertTriangle />, text: `Budget at ${usedPercent}% — ${fmtInt(remaining)} remaining` },
                caution:  { cls: "int-alert-caution",  icon: <FiInfo />,          text: `Budget at ${usedPercent}% — monitor spending` },
                healthy:  { cls: "int-alert-healthy",  icon: <FiCheckCircle />,   text: `Budget healthy — ${fmtInt(remaining)} remaining (${100 - usedPercent}%)` },
              };
              const c = cfg[level] || cfg.healthy;
              return (
                <div className={`int-alert-banner ${c.cls}`}>
                  {c.icon} <span>{c.text}</span>
                  <div className="int-budget-track"><div className="int-budget-fill" style={{ width: `${Math.min(usedPercent,100)}%` }} /></div>
                </div>
              );
            })()}

            {intLoading ? (
              <div className="int-skeleton-grid">
                {[...Array(6)].map((_,i) => <div key={i} className="int-skeleton" />)}
              </div>
            ) : intDashboard ? (() => {
              const kpi = intDashboard.kpi || {};
              const trend = intDashboard.monthlyTrend || [];
              const cats = intDashboard.expenseByCategory || [];
              const products = intDashboard.products?.top || [];
              const payments = intDashboard.paymentMethods || [];
              const maxRev = Math.max(...trend.map(t => t.revenue || 0), 1);
              const piColors = ["#667eea","#f6ad55","#68d391","#fc8181","#63b3ed","#b794f4","#4fd1c5","#f687b3"];
              return (
                <>
                  {/* KPI Grid */}
                  <div className="int-kpi-grid">
                    {[
                      { label: "Total Revenue",  val: fmtShortInt(kpi.totalRevenue),  growth: kpi.revenueGrowth,  color: "#48bb78", icon: <FiTrendingUp />, sub: null },
                      { label: "Total Expenses", val: fmtShortInt(kpi.totalExpenses), growth: kpi.expenseGrowth, color: "#f56565", icon: <FiTrendingDown />, sub: null },
                      { label: "Net Profit",     val: fmtShortInt(kpi.netProfit),     growth: kpi.profitGrowth,  color: kpi.netProfit >= 0 ? "#667eea" : "#f56565", icon: <FiBarChart2 />, sub: null },
                      { label: "Refund Loss",    val: fmtShortInt(kpi.refundLoss),    growth: null,              color: "#ed8936", icon: <FiRefreshCw />, sub: `${kpi.refundedOrders||0} refunded` },
                      { label: "Total Orders",   val: kpi.totalOrders || 0,           growth: kpi.orderGrowth,   color: "#9f7aea", icon: <FiPieChart />, sub: `${kpi.paidOrders||0} paid` },
                      { label: "Refund Rate",    val: `${kpi.refundRate||0}%`,        growth: null,              color: kpi.refundRate > 10 ? "#f56565" : kpi.refundRate > 5 ? "#ed8936" : "#48bb78", icon: <FiInfo />, sub: null },
                    ].map((k) => (
                      <div key={k.label} className="int-kpi-card">
                        <div className="int-kpi-icon" style={{ background: `${k.color}22`, color: k.color }}>{k.icon}</div>
                        <div className="int-kpi-body">
                          <span className="int-kpi-label">{k.label}</span>
                          <span className="int-kpi-value">{k.val}</span>
                          {k.sub && <span className="int-kpi-sub">{k.sub}</span>}
                          {k.growth !== null && k.growth !== undefined && (
                            <span className={`int-kpi-growth ${k.growth > 0 ? "pos" : k.growth < 0 ? "neg" : ""}`}>
                              {k.growth > 0 ? <FiTrendingUp /> : k.growth < 0 ? <FiTrendingDown /> : null}
                              {k.growth > 0 ? "+" : ""}{k.growth}% vs prev
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Revenue Chart */}
                  <div className="int-section">
                    <div className="int-section-hdr"><FiBarChart2 /> Monthly Revenue Trend</div>
                    {trend.length === 0 ? <div className="int-empty">No trend data available</div> : (
                      <div className="int-bar-chart">
                        {trend.slice(-8).map((t, i) => {
                          const h = Math.max(((t.revenue||0)/maxRev)*110, 4);
                          return (
                            <div key={i} className="int-bar-item">
                              <div className="int-bar-val">{fmtShortInt(t.revenue)}</div>
                              <div className="int-bar" style={{ height: `${h}px`, maxHeight: '120px' }} title={`${t.month}: ${fmtInt(t.revenue)}`} />
                              <div className="int-bar-lbl">{(t.month||'').split(' ')[0]}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Two columns: Categories + Payments */}
                  <div className="int-two-col">
                    <div className="int-section">
                      <div className="int-section-hdr"><FiPieChart /> Expense by Category</div>
                      {cats.length === 0 ? <div className="int-empty">No expense data</div> : (
                        <div className="int-cat-list">
                          {cats.slice(0,8).map((c,i) => {
                            const pct = kpi.totalExpenses > 0 ? ((c.total/kpi.totalExpenses)*100).toFixed(1) : 0;
                            return (
                              <div key={c.category} className="int-cat-row">
                                <div className="int-cat-dot" style={{ background: piColors[i%piColors.length] }} />
                                <span className="int-cat-name">{c.category}</span>
                                <div className="int-cat-bar-wrap"><div className="int-cat-bar-fill" style={{ width:`${pct}%`, background: piColors[i%piColors.length] }} /></div>
                                <span className="int-cat-pct">{pct}%</span>
                                <span className="int-cat-amt">{fmtShortInt(c.total)}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <div className="int-section">
                      <div className="int-section-hdr"><FiBarChart2 /> Payment Methods</div>
                      {payments.length === 0 ? <div className="int-empty">No payment data</div> : (
                        <div className="int-pay-list">
                          {payments.map(pm => (
                            <div key={pm.method} className="int-pay-row">
                              <span className="int-pay-method">{pm.method}</span>
                              <span className="int-pay-count">{pm.count} orders</span>
                              <span className="int-pay-rev">{fmtShortInt(pm.revenue)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Product Leaderboard */}
                  {products.length > 0 && (
                    <div className="int-section">
                      <div className="int-section-hdr"><FiZap /> Product Performance</div>
                      <div className="int-table-wrap">
                        <table className="int-table">
                          <thead><tr><th>#</th><th>Product</th><th>Units</th><th>Revenue</th><th>Refunds</th><th>Net</th></tr></thead>
                          <tbody>
                            {products.slice(0,8).map((p,i) => {
                              const net = (p.revenue||0) - (p.refunds||0);
                              return (
                                <tr key={p.name}>
                                  <td><span className="int-rank">{i+1}</span></td>
                                  <td className="int-pname">{p.name}</td>
                                  <td>{p.qty}</td>
                                  <td style={{ color:"#48bb78", fontWeight:700 }}>{fmtInt(p.revenue)}</td>
                                  <td style={{ color: p.refunds>0?"#f56565":"#a0aec0" }}>{fmtInt(p.refunds||0)}</td>
                                  <td style={{ color: net>=0?"#667eea":"#f56565", fontWeight:700 }}>{fmtInt(net)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Smart Insights */}
                  {intInsights.length > 0 && (
                    <div className="int-section">
                      <div className="int-section-hdr"><FiZap /> Smart Insights <span className="int-badge">{intInsights.length}</span></div>
                      <div className="int-insights-grid">
                        {intInsights.map(ins => {
                          const meta = {
                            positive: { border:"#68d391", bg:"#f0fff4", color:"#276749" },
                            negative: { border:"#fc8181", bg:"#fff5f5", color:"#c53030" },
                            warning:  { border:"#f6ad55", bg:"#fffaf0", color:"#c05621" },
                            info:     { border:"#63b3ed", bg:"#ebf8ff", color:"#2c5282" },
                          }[ins.severity] || { border:"#63b3ed", bg:"#ebf8ff", color:"#2c5282" };
                          return (
                            <div key={ins.id} className="int-insight-card" style={{ borderLeft:`4px solid ${meta.border}`, background: meta.bg }}>
                              <span className="int-insight-icon">{ins.icon}</span>
                              <p style={{ color: meta.color, margin:0, fontSize:13, lineHeight:1.6 }}>{ins.message}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Export Buttons */}
                  <div className="int-section">
                    <div className="int-section-hdr"><FiDownload /> Export PDF Reports</div>
                    <div className="int-export-grid">
                      {[
                        { label:"Monthly Summary", type:"monthly",     icon:"📊" },
                        { label:"Profit & Loss",   type:"profit_loss", icon:"💰" },
                        { label:"Refund Report",   type:"refund",      icon:"🔄" },
                        { label:"Expense Report",  type:"expense",     icon:"💸" },
                        { label:"Product Report",  type:"product",     icon:"📦" },
                      ].map(r => (
                        <button key={r.type} className="int-export-btn" onClick={() => handleIntExport(r.type)} disabled={intExporting}>
                          <span>{r.icon}</span> {r.label} <FiDownload size={13} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              );
            })() : !intLoading && (
              <div className="int-empty" style={{ padding:40, textAlign:"center" }}>Click a period above to load intelligence data</div>
            )}
          </div>
        )}

        {/* ── AUDIT TRAIL TAB ── */}
        {activeTab === "audit" && (
          <div className="int-section" style={{ marginTop:0 }}>
            <div className="int-section-hdr"><FiShield /> Finance Audit Trail
              <span style={{ fontSize:12, color:"#718096", marginLeft:"auto", fontWeight:400 }}>All admin finance actions logged here</span>
            </div>
            {auditLoading ? (
              <div className="loading">⏳ Loading audit log...</div>
            ) : auditLogs.length === 0 ? (
              <div className="empty-state"><FiShield size={34} /><h4>No audit entries yet</h4><p>Actions will appear as transactions are added, edited, or deleted.</p></div>
            ) : (
              <div className="table-responsive">
                <table className="entries-table">
                  <thead><tr><th>Timestamp</th><th>Action</th><th>Entity</th><th>Performed By</th><th>Note</th></tr></thead>
                  <tbody>
                    {auditLogs.map(log => {
                      const actionColors = { create:"#48bb78", update:"#667eea", delete:"#f56565", export:"#ed8936", budget_set:"#9f7aea", budget_delete:"#f56565" };
                      const c = actionColors[log.action] || "#718096";
                      return (
                        <tr key={log._id}>
                          <td style={{ fontSize:12 }}>{new Date(log.createdAt).toLocaleString("en-LK")}</td>
                          <td><span style={{ background:`${c}22`, color:c, borderRadius:6, padding:"2px 10px", fontSize:12, fontWeight:700, textTransform:"capitalize" }}>{(log.action||'').replace('_',' ')}</span></td>
                          <td style={{ fontSize:12, color:"#718096" }}>{log.entityType}</td>
                          <td style={{ fontWeight:600, fontSize:13 }}>{log.performedBy}</td>
                          <td className="description" style={{ maxWidth:300 }}>{log.note || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {showAddTransactionModal && (
        <div className="modal-overlay" onClick={() => setShowAddTransactionModal(false)}>
          <div className="modal-content add-transaction-modal" onClick={(e) => e.stopPropagation()}>
            <h3>➕ Add Transaction</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Transaction Type *</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, category: "" })} required>
                    {TRANSACTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Category *</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required>
                    <option value="">Select Category</option>
                    {getCategories().map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Amount (LKR) *</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00"
                    step="0.01"
                    min="0.01"
                    max={MAX_TRANSACTION_AMOUNT}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Payment Method *</label>
                  <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} required>
                    {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Payment Status *</label>
                  <select className={`status-select ${(form.paymentStatus || "completed").toLowerCase()}`} value={form.paymentStatus} onChange={(e) => handlePaymentStatusChange(e.target.value)} required>
                    {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Transaction Date *</label>
                  <input
                    type="date"
                    value={form.transactionDate || getTodayDate()}
                    min={getMinimumTransactionDate()}
                    max={getTodayDate()}
                    onChange={(e) => setForm({ ...form, transactionDate: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Reference ID</label>
                  <input type="text" value={form.referenceId} readOnly style={{ backgroundColor: "#f5f5f5", cursor: "not-allowed" }} />
                </div>
              </div>

              <div className="form-group full">
                <label>Description *</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief description of the transaction"
                  minLength={MIN_DESCRIPTION_LENGTH}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  required
                />
                <small>{(form.description || "").length}/{MAX_DESCRIPTION_LENGTH}</small>
              </div>

              <div className="form-group full">
                <label>Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Additional notes (optional)"
                  rows="3"
                  maxLength={MAX_NOTES_LENGTH}
                />
                <small>{(form.notes || "").length}/{MAX_NOTES_LENGTH}</small>
              </div>

              <div className="modal-actions">
                <button type="submit" className="confirm-btn">
                  <FiPlus /> Save Transaction
                </button>
                <button type="button" className="cancel-btn" onClick={() => setShowAddTransactionModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>⚠️ Delete Transaction</h3>
            <p>Are you sure you want to delete this transaction? This action cannot be undone.</p>
            <div className="modal-actions">
              <button onClick={confirmDelete} className="confirm-btn">Delete Permanently</button>
              <button onClick={() => setShowDeleteModal(false)} className="cancel-btn">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {showViewModal && selectedEntry && (
        <div className="modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="modal-content view-modal" onClick={(e) => e.stopPropagation()}>
            <h3>📄 Transaction Details</h3>
            <div className="detail-grid">
              <div><strong>Type:</strong> {selectedEntry.type || "N/A"}</div>
              <div><strong>Category:</strong> {selectedEntry.category || "Other"}</div>
              <div><strong>Amount:</strong> Rs {parseFloat(selectedEntry.amount || 0).toFixed(2)}</div>
              <div><strong>Status:</strong> {selectedEntry.paymentStatus || "Completed"}</div>
              <div><strong>Payment Method:</strong> {selectedEntry.paymentMethod || "N/A"}</div>
              <div><strong>Reference:</strong> {selectedEntry.reference || selectedEntry.referenceId || "-"}</div>
              <div><strong>Date:</strong> {new Date(selectedEntry.createdAt || selectedEntry.date).toLocaleString("en-LK")}</div>
              <div><strong>Notes:</strong> {selectedEntry.notes || "-"}</div>
            </div>
            <div className="detail-description">
              <strong>Description:</strong>
              <p>{selectedEntry.description || "-"}</p>
            </div>
            <div className="modal-actions">
              <button className="confirm-btn" onClick={() => openInvoicePreview(selectedEntry)}>
                <FiDownload /> Download Invoice
              </button>
              <button className="cancel-btn" onClick={() => setShowViewModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {invoicePreviewOpen && selectedEntry && (
        <div className="modal-overlay" onClick={() => setInvoicePreviewOpen(false)}>
          <div className="modal-content invoice-preview-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Invoice Preview</h3>
            <div className="invoice-preview-header">
              <div className="invoice-logo">SWAG</div>
              <div>
                <div className="invoice-shop-name">SWAG INVENTORY OS</div>
                <div className="invoice-tagline">Professional Transaction Invoice</div>
                <div className="invoice-contact">167/A,galle road,kollupitya,colombo</div>
                <div className="invoice-contact">swag@gmail.com | +94703374433</div>
              </div>
            </div>

            <div className="invoice-preview-grid">
              <div><strong>Invoice No:</strong> INV-{(selectedEntry.reference || selectedEntry.referenceId || "N/A")}</div>
              <div><strong>Reference ID:</strong> {selectedEntry.reference || selectedEntry.referenceId || "N/A"}</div>
              <div><strong>Issue Date:</strong> {new Date().toLocaleDateString("en-LK")}</div>
              <div><strong>Issue Time:</strong> {new Date().toLocaleTimeString("en-LK")}</div>
              <div><strong>Transaction Date:</strong> {new Date(selectedEntry.createdAt || selectedEntry.date).toLocaleDateString("en-LK")}</div>
              <div><strong>Status:</strong> <span className={`status-badge ${(selectedEntry.paymentStatus || "Completed").toLowerCase()}`}>{selectedEntry.paymentStatus || "Completed"}</span></div>
            </div>

            <div className="invoice-preview-total">
              Total Amount: {formatCurrency(selectedEntry.amount || 0)}
            </div>

            <div className="detail-description">
              <strong>Description:</strong>
              <p>{selectedEntry.description || "-"}</p>
            </div>

            <div className="modal-actions">
              <button
                className="confirm-btn"
                onClick={() => downloadTransactionInvoice(selectedEntry)}
                disabled={invoiceGeneratingId === selectedEntry._id || !user || user.email !== "admin@swag.com"}
              >
                <FiDownload /> {invoiceGeneratingId === selectedEntry._id ? "Generating..." : "Download PDF"}
              </button>
              <button className="cancel-btn" onClick={() => setInvoicePreviewOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
