import React, { useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  FiHome, FiPackage, FiShoppingCart, FiDollarSign, FiLogOut, FiBell, FiUser,
  FiMenu, FiPlus, FiEdit, FiTrash2, FiTrendingUp, FiTrendingDown, FiDownload,
  FiRefreshCw, FiCalendar, FiAlertCircle, FiAlertTriangle, FiCheckCircle,
  FiInfo, FiPieChart, FiBarChart2, FiX, FiSave, FiShield, FiZap,
} from "react-icons/fi";
import "./Finance.css";

const API = "http://localhost:5001/api/finance";

const fmt = (n) =>
  `Rs. ${Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtShort = (n) => {
  const v = Number(n || 0);
  if (v >= 1000000) return `Rs. ${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000) return `Rs. ${(v / 1000).toFixed(1)}K`;
  return fmt(v);
};

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" }) : "—";

const EXPENSE_CATEGORIES = [
  "Inventory Purchase", "Marketing", "Delivery / Shipping", "Packaging",
  "Platform / Maintenance", "Salary", "Rent", "Utilities", "Miscellaneous", "Other Expense",
];
const INCOME_CATEGORIES = ["Sales", "Manual Income", "Other Income"];
const REFUND_CATEGORIES = ["Customer Refund", "Return Refund", "Partial Refund"];
const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Card", "Online Payment", "COD"];
const PAYMENT_STATUSES = ["Pending", "Completed", "Failed", "Cancelled"];

const PERIOD_OPTIONS = [
  { label: "Today", value: "today" },
  { label: "Last 7 Days", value: "7d" },
  { label: "Last 30 Days", value: "30d" },
  { label: "This Month", value: "this_month" },
  { label: "This Year", value: "this_year" },
  { label: "Custom Range", value: "custom" },
];

const SEVERITY_META = {
  positive: { icon: <FiTrendingUp />, bg: "#f0fff4", border: "#68d391", text: "#276749" },
  negative: { icon: <FiTrendingDown />, bg: "#fff5f5", border: "#fc8181", text: "#c53030" },
  warning:  { icon: <FiAlertTriangle />, bg: "#fffaf0", border: "#f6ad55", text: "#c05621" },
  info:     { icon: <FiInfo />, bg: "#ebf8ff", border: "#63b3ed", text: "#2c5282" },
};

const generateTransactionId = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const r = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `TXN-${d}-${r}`;
};

// ─── Toast ────────────────────────────────────────────────────
const EMPTY_FORM = {
  type: "Expense", amount: "", description: "", category: "Miscellaneous",
  paymentMethod: "Cash", paymentStatus: "Completed", notes: "",
  date: new Date().toISOString().slice(0, 10), reference: generateTransactionId(),
};

function Toast({ msg, type, onDone }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  if (!msg) return null;
  const colors = { success: "#276749", error: "#c53030", info: "#2c5282" };
  const bgs    = { success: "#f0fff4", error: "#fff5f5", info: "#ebf8ff" };
  return (
    <div style={{ position: "fixed", bottom: 30, right: 30, zIndex: 9999, background: bgs[type] || bgs.info, color: colors[type] || colors.info, border: `1px solid ${colors[type] || colors.info}`, borderRadius: 12, padding: "12px 20px", fontWeight: 600, fontSize: 14, boxShadow: "0 4px 20px rgba(0,0,0,0.12)", display: "flex", alignItems: "center", gap: 10, maxWidth: 380 }}>
      {type === "success" ? <FiCheckCircle /> : type === "error" ? <FiAlertCircle /> : <FiInfo />}
      {msg}
      <button onClick={onDone} style={{ background: "none", border: "none", cursor: "pointer", marginLeft: 6, color: "inherit", fontSize: 16 }}><FiX /></button>
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────
function KpiCard({ label, value, growth, icon, color = "#667eea", sub }) {
  const isPositive = growth > 0;
  const isNegative = growth < 0;
  return (
    <div className="fin-kpi-card">
      <div className="fin-kpi-icon" style={{ background: `linear-gradient(135deg, ${color}22, ${color}44)`, color }}>
        {icon}
      </div>
      <div className="fin-kpi-body">
        <span className="fin-kpi-label">{label}</span>
        <span className="fin-kpi-value">{value}</span>
        {sub && <span className="fin-kpi-sub">{sub}</span>}
        {growth !== undefined && growth !== null && (
          <span className={`fin-kpi-growth ${isPositive ? "pos" : isNegative ? "neg" : "neutral"}`}>
            {isPositive ? <FiTrendingUp /> : isNegative ? <FiTrendingDown /> : null}
            {isPositive ? "+" : ""}{growth}% vs prev period
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Budget Alert Banner ──────────────────────────────────────
function BudgetBanner({ budget }) {
  if (!budget || !budget.budgetAmount) return null;
  const { level, usedPercent, remaining, overspent, budgetAmount, targetProfit, netProfit, profitAchieved } = budget;
  const cfg = {
    exceeded: { bg: "#fff5f5", border: "#fc8181", text: "#c53030", icon: <FiAlertCircle />, msg: `Monthly expense budget EXCEEDED! Overspent by ${fmt(overspent)}` },
    warning:  { bg: "#fffaf0", border: "#f6ad55", text: "#c05621", icon: <FiAlertTriangle />, msg: `Expense budget at ${usedPercent}% — ${fmt(remaining)} remaining` },
    caution:  { bg: "#fffff0", border: "#ecc94b", text: "#744210", icon: <FiAlertTriangle />, msg: `Expense budget at ${usedPercent}% — monitor spending` },
    healthy:  { bg: "#f0fff4", border: "#68d391", text: "#276749", icon: <FiCheckCircle />, msg: `Budget healthy — ${fmt(remaining)} remaining (${100 - usedPercent}%)` },
  };
  const c = cfg[level] || cfg.healthy;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
      <div className="fin-alert-banner" style={{ background: c.bg, border: `1px solid ${c.border}`, color: c.text }}>
        {c.icon} <span>{c.msg}</span>
        <div className="fin-budget-bar-wrap">
          <div className="fin-budget-bar" style={{ width: `${Math.min(usedPercent, 100)}%`, background: c.border }} />
        </div>
      </div>
      {targetProfit > 0 && (
        <div className="fin-alert-banner" style={{ background: profitAchieved ? "#f0fff4" : "#fffaf0", border: `1px solid ${profitAchieved ? "#68d391" : "#f6ad55"}`, color: profitAchieved ? "#276749" : "#c05621" }}>
          {profitAchieved ? <FiCheckCircle /> : <FiAlertTriangle />}
          <span>
            {profitAchieved
              ? `Profit target achieved! ${fmt(netProfit)} / ${fmt(targetProfit)}`
              : `Profit target: ${fmt(netProfit)} / ${fmt(targetProfit)} — need ${fmt(targetProfit - netProfit)} more`}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Insight Cards ────────────────────────────────────────────
function InsightPanel({ insights }) {
  if (!insights || insights.length === 0) return null;
  return (
    <div className="fin-section">
      <div className="fin-section-header">
        <FiZap /> Smart Insights
        <span className="fin-badge">{insights.length}</span>
      </div>
      <div className="fin-insights-grid">
        {insights.map((ins) => {
          const m = SEVERITY_META[ins.severity] || SEVERITY_META.info;
          return (
            <div key={ins.id} className="fin-insight-card" style={{ background: m.bg, borderLeft: `4px solid ${m.border}` }}>
              <span className="fin-insight-icon" style={{ color: m.border }}>{ins.icon}</span>
              <p style={{ color: m.text, margin: 0, fontSize: 13, lineHeight: 1.6 }}>{ins.message}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Simple Bar Chart (pure CSS/div) ─────────────────────────
function MiniBarChart({ data, valueKey = "revenue", labelKey = "month", color = "#667eea" }) {
  if (!data || data.length === 0) return <div className="fin-empty-chart">No data for chart</div>;
  const max = Math.max(...data.map((d) => d[valueKey] || 0), 1);
  return (
    <div className="fin-bar-chart">
      {data.slice(-8).map((d, i) => {
        const h = Math.max(((d[valueKey] || 0) / max) * 120, 4);
        return (
          <div key={i} className="fin-bar-item">
            <div className="fin-bar-value">{fmtShort(d[valueKey])}</div>
            <div className="fin-bar" style={{ height: h, background: color }} title={`${d[labelKey]}: ${fmt(d[valueKey])}`} />
            <div className="fin-bar-label">{(d[labelKey] || "").split(" ")[0]}</div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Category Pie (CSS only) ──────────────────────────────────
function CategoryBreakdown({ data, total }) {
  if (!data || data.length === 0) return <div className="fin-empty-chart">No expense data</div>;
  const colors = ["#667eea", "#f6ad55", "#68d391", "#fc8181", "#63b3ed", "#b794f4", "#4fd1c5", "#f687b3"];
  return (
    <div className="fin-cat-list">
      {data.slice(0, 8).map((cat, i) => {
        const pct = total > 0 ? ((cat.total / total) * 100).toFixed(1) : 0;
        return (
          <div key={cat.category} className="fin-cat-row">
            <div className="fin-cat-dot" style={{ background: colors[i % colors.length] }} />
            <span className="fin-cat-name">{cat.category}</span>
            <div className="fin-cat-bar-wrap">
              <div className="fin-cat-bar-fill" style={{ width: `${pct}%`, background: colors[i % colors.length] }} />
            </div>
            <span className="fin-cat-pct">{pct}%</span>
            <span className="fin-cat-amt">{fmtShort(cat.total)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN PAGE COMPONENT
// ─────────────────────────────────────────────────────────────

export default function FinancePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const getCurrentMonth = () => new Date().toISOString().slice(0, 7);

  // ── Tabs ──────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard | transactions | budget | audit

  // ── Period filter ─────────────────────────────────────────
  const [period, setPeriod] = useState("this_month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  // ── Data states ────────────────────────────────────────────
  const [dashboard, setDashboard] = useState(null);
  const [insights, setInsights] = useState([]);
  const [budgetAlerts, setBudgetAlerts] = useState(null);
  const [entries, setEntries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dashLoading, setDashLoading] = useState(false);

  // ── Form states ────────────────────────────────────────────
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editId, setEditId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");

  // ── Budget form ────────────────────────────────────────────
  const [budgetForm, setBudgetForm] = useState({ budgetAmount: "", targetProfit: "" });
  const [savingBudget, setSavingBudget] = useState(false);

  // ── Toast / UI ─────────────────────────────────────────────
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);
  const formRef = useRef(null);

  const showToast = (msg, type = "success") => setToast({ msg, type });

  // ── Auth guard ─────────────────────────────────────────────
  useEffect(() => {
    if (!user || user.email !== "admin@swag.com") navigate("/auth");
  }, [user, navigate]);

  // ── Period query params ────────────────────────────────────
  const buildPeriodParams = useCallback(() => {
    const params = { period };
    if (period === "custom") {
      if (!customStart || !customEnd) return null;
      if (new Date(customStart) > new Date(customEnd)) { showToast("Start date must not be after end date", "error"); return null; }
      params.startDate = customStart;
      params.endDate = customEnd;
    }
    return params;
  }, [period, customStart, customEnd]);

  // ── Fetch dashboard ────────────────────────────────────────
  const fetchDashboard = useCallback(async () => {
    const params = buildPeriodParams();
    if (!params) return;
    setDashLoading(true);
    try {
      const [dashRes, insightRes, alertRes] = await Promise.all([
        axios.get(`${API}/dashboard`, { params }),
        axios.get(`${API}/insights`, { params }),
        axios.get(`${API}/budget-alerts`, { params: { month: selectedMonth } }),
      ]);
      setDashboard(dashRes.data);
      setInsights(insightRes.data?.insights || []);
      setBudgetAlerts(alertRes.data);
    } catch {
      showToast("Failed to load dashboard data", "error");
    } finally {
      setDashLoading(false);
    }
  }, [buildPeriodParams, selectedMonth]);

  // ── Fetch entries ──────────────────────────────────────────
  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}`, { params: { limit: 100 } });
      setEntries(Array.isArray(res.data) ? res.data : res.data?.data || []);
    } catch {
      showToast("Failed to fetch transactions", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Fetch audit log ────────────────────────────────────────
  const fetchAuditLog = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/audit`);
      setAuditLogs(res.data?.data || []);
    } catch { /* silent */ }
  }, []);

  // ── Fetch budget ───────────────────────────────────────────
  const fetchBudget = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/budget`, { params: { month: selectedMonth } });
      setBudgetForm({
        budgetAmount: res.data.budgetAmount ? String(res.data.budgetAmount) : "",
        targetProfit: res.data.targetProfit ? String(res.data.targetProfit) : "",
      });
    } catch { /* silent */ }
  }, [selectedMonth]);

  useEffect(() => {
    if (!user || user.email !== "admin@swag.com") return;
    fetchDashboard();
    fetchEntries();
    fetchBudget();
  }, [fetchDashboard, fetchEntries, fetchBudget, user, period, customStart, customEnd, selectedMonth]);

  useEffect(() => {
    if (activeTab === "audit") fetchAuditLog();
  }, [activeTab, fetchAuditLog]);

  // ── Categories by type ─────────────────────────────────────
  const categoriesForType = (type) => {
    if (type === "Income") return INCOME_CATEGORIES;
    if (type === "Refund") return REFUND_CATEGORIES;
    return EXPENSE_CATEGORIES;
  };

  // ── Form submit ────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || isNaN(parseFloat(form.amount)) || parseFloat(form.amount) <= 0) {
      showToast("Please enter a valid amount greater than 0", "error"); return;
    }
    if (!form.description || form.description.trim().length < 5) {
      showToast("Description must be at least 5 characters", "error"); return;
    }
    const today = new Date().toISOString().slice(0, 10);
    if (form.date > today) { showToast("Future dates are not allowed", "error"); return; }

    setSubmitting(true);
    try {
      const payload = { ...form, amount: parseFloat(form.amount) };
      if (editId) {
        await axios.put(`${API}/${editId}`, payload);
        showToast("Transaction updated successfully");
      } else {
        await axios.post(`${API}`, payload);
        showToast("Transaction added successfully");
      }
      setForm({ ...EMPTY_FORM, reference: generateTransactionId() });
      setEditId(null);
      await fetchEntries();
      await fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.details || err.response?.data?.error || "Failed to save transaction", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (entry) => {
    setForm({
      type: entry.type || "Expense",
      amount: String(entry.amount || ""),
      description: entry.description || "",
      category: entry.category || "Miscellaneous",
      paymentMethod: entry.paymentMethod || "Cash",
      paymentStatus: entry.paymentStatus || "Completed",
      notes: entry.notes || "",
      date: entry.date ? entry.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      reference: entry.referenceId || entry.reference || "",
    });
    setEditId(entry._id);
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this transaction? This cannot be undone.")) return;
    setDeletingId(id);
    try {
      await axios.delete(`${API}/${id}`);
      showToast("Transaction deleted");
      await fetchEntries();
      await fetchDashboard();
    } catch {
      showToast("Failed to delete transaction", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleBudgetSubmit = async (e) => {
    e.preventDefault();
    const budgetAmount = parseFloat(budgetForm.budgetAmount || 0);
    const targetProfit = parseFloat(budgetForm.targetProfit || 0);
    if (isNaN(budgetAmount) || budgetAmount < 0) { showToast("Enter a valid budget amount", "error"); return; }
    setSavingBudget(true);
    try {
      await axios.put(`${API}/budget`, { month: selectedMonth, budgetAmount, targetProfit });
      showToast("Budget saved successfully");
      await fetchBudget();
      await fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.details || "Failed to save budget", "error");
    } finally {
      setSavingBudget(false);
    }
  };

  const handleExport = async (type = "monthly") => {
    const params = buildPeriodParams();
    if (!params) return;
    setExportLoading(true);
    try {
      const res = await axios.get(`${API}/export`, {
        params: { ...params, type }, responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `swag-finance-${type}-${Date.now()}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast("Report downloaded successfully");
    } catch {
      showToast("Failed to generate PDF report", "error");
    } finally {
      setExportLoading(false);
    }
  };

  // ── Derived data ───────────────────────────────────────────
  const kpi = dashboard?.kpi || {};
  const monthlyTrend = dashboard?.monthlyTrend || [];
  const topProducts = dashboard?.products?.top || [];
  const expenseCats = dashboard?.expenseByCategory || [];
  const paymentMethods = dashboard?.paymentMethods || [];

  const filteredEntries = entries.filter((e) => {
    const mt = filterType === "all" || e.type === filterType;
    const mc = filterCategory === "all" || e.category === filterCategory;
    return mt && mc;
  });
  const categories = [...new Set(entries.map((e) => e.category || "Other"))];

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────

  return (
    <div className="admin-container">
      <Toast msg={toast.msg} type={toast.type} onDone={() => setToast({ msg: "", type: "success" })} />

      {/* HEADER */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}><FiMenu /></button>
          <h1>SWAG <span className="admin-text">Finance</span></h1>
        </div>
        <div className="header-right">
          <button className="icon-btn" title="Refresh" onClick={() => { fetchDashboard(); fetchEntries(); }}>
            <FiRefreshCw />
          </button>
          <div className="user-profile">
            <div className="user-avatar-small"><FiUser /></div>
            <span>{user?.email || "Admin"}</span>
          </div>
        </div>
      </header>

      <div className="admin-content">
        {/* SIDEBAR */}
        <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="sidebar-header"><h2><span className="logo-highlight">SWAG</span> Dashboard</h2></div>
          <nav className="sidebar-nav">
            <ul>
              <li onClick={() => navigate("/dashboard")} className={location.pathname === "/dashboard" ? "active" : ""}><FiHome /> Dashboard</li>
              <li onClick={() => navigate("/admin")} className={location.pathname === "/admin" ? "active" : ""}><FiPackage /> Products</li>
              <li onClick={() => navigate("/orders")} className={location.pathname === "/orders" ? "active" : ""}><FiShoppingCart /> Orders</li>
              <li onClick={() => navigate("/finance")} className={location.pathname === "/finance" ? "active" : ""}><FiDollarSign /> Finance</li>
            </ul>
          </nav>
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={() => { logout(); navigate("/auth"); }}><FiLogOut /> Logout</button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="admin-main">
          {/* PAGE HEADER */}
          <div className="page-header">
            <div>
              <h2 className="page-title">Finance Intelligence</h2>
              <p className="page-subtitle">Real-time profit analytics, smart insights & expense management</p>
            </div>
            <div className="header-actions">
              <button className="btn-icon" onClick={() => handleExport("monthly")} disabled={exportLoading}>
                <FiDownload /> {exportLoading ? "Generating..." : "Export PDF"}
              </button>
            </div>
          </div>

          {/* TABS */}
          <div className="fin-tabs">
            {[
              { id: "dashboard", label: "Dashboard", icon: <FiBarChart2 /> },
              { id: "transactions", label: "Transactions", icon: <FiDollarSign /> },
              { id: "budget", label: "Budget", icon: <FiPieChart /> },
              { id: "audit", label: "Audit Trail", icon: <FiShield /> },
            ].map((tab) => (
              <button
                key={tab.id}
                className={`fin-tab ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* ══════════════════════════════════════════════════════════
              TAB: DASHBOARD
          ══════════════════════════════════════════════════════════ */}
          {activeTab === "dashboard" && (
            <>
              {/* Period Filter */}
              <div className="fin-period-bar">
                {PERIOD_OPTIONS.map((p) => (
                  <button
                    key={p.value}
                    className={`fin-period-btn ${period === p.value ? "active" : ""}`}
                    onClick={() => setPeriod(p.value)}
                  >
                    {p.label}
                  </button>
                ))}
                {period === "custom" && (
                  <div className="fin-custom-range">
                    <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} max={customEnd || new Date().toISOString().slice(0, 10)} />
                    <span>to</span>
                    <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} min={customStart} max={new Date().toISOString().slice(0, 10)} />
                  </div>
                )}
              </div>

              {/* Budget Alerts */}
              {budgetAlerts && <BudgetBanner budget={budgetAlerts} />}

              {/* KPI Cards */}
              {dashLoading ? (
                <div className="fin-skeleton-grid">
                  {[...Array(6)].map((_, i) => <div key={i} className="fin-skeleton" />)}
                </div>
              ) : (
                <div className="fin-kpi-grid">
                  <KpiCard label="Total Revenue" value={fmtShort(kpi.totalRevenue)} growth={kpi.revenueGrowth} icon={<FiTrendingUp />} color="#48bb78" />
                  <KpiCard label="Total Expenses" value={fmtShort(kpi.totalExpenses)} growth={kpi.expenseGrowth} icon={<FiTrendingDown />} color="#f56565" />
                  <KpiCard label="Net Profit" value={fmtShort(kpi.netProfit)} growth={kpi.profitGrowth} icon={<FiDollarSign />} color={kpi.netProfit >= 0 ? "#667eea" : "#f56565"} />
                  <KpiCard label="Refund Loss" value={fmtShort(kpi.refundLoss)} icon={<FiAlertCircle />} color="#ed8936" sub={`${kpi.refundedOrders || 0} refunded orders`} />
                  <KpiCard label="Total Orders" value={kpi.totalOrders || 0} growth={kpi.orderGrowth} icon={<FiShoppingCart />} color="#9f7aea" sub={`${kpi.paidOrders || 0} paid`} />
                  <KpiCard label="Refund Rate" value={`${kpi.refundRate || 0}%`} icon={<FiRefreshCw />} color={kpi.refundRate > 10 ? "#f56565" : kpi.refundRate > 5 ? "#ed8936" : "#48bb78"} />
                </div>
              )}

              {/* Revenue Trend Chart */}
              <div className="fin-section">
                <div className="fin-section-header"><FiBarChart2 /> Monthly Revenue Trend</div>
                <MiniBarChart data={monthlyTrend} valueKey="revenue" labelKey="month" color="#667eea" />
              </div>

              {/* Expense Categories + Payment Methods */}
              <div className="fin-two-col">
                <div className="fin-section">
                  <div className="fin-section-header"><FiPieChart /> Expense by Category</div>
                  <CategoryBreakdown data={expenseCats} total={kpi.totalExpenses} />
                </div>
                <div className="fin-section">
                  <div className="fin-section-header"><FiBarChart2 /> Payment Methods</div>
                  {paymentMethods.length === 0 ? (
                    <div className="fin-empty-chart">No payment data</div>
                  ) : (
                    <div className="fin-pay-table">
                      {paymentMethods.map((pm) => (
                        <div key={pm.method} className="fin-pay-row">
                          <span className="fin-pay-method">{pm.method}</span>
                          <span className="fin-pay-count">{pm.count} orders</span>
                          <span className="fin-pay-rev">{fmtShort(pm.revenue)}</span>
                          {pm.refunds > 0 && <span className="fin-pay-ref" style={{ color: "#f56565" }}>-{fmtShort(pm.refunds)}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Product Performance */}
              <div className="fin-section">
                <div className="fin-section-header"><FiZap /> Product Performance</div>
                {topProducts.length === 0 ? (
                  <div className="fin-empty-chart">No product data available</div>
                ) : (
                  <div className="fin-product-table-wrap">
                    <table className="fin-table">
                      <thead><tr><th>Rank</th><th>Product</th><th>Units Sold</th><th>Revenue</th><th>Refunds</th><th>Net</th></tr></thead>
                      <tbody>
                        {topProducts.slice(0, 8).map((p, i) => {
                          const net = (p.revenue || 0) - (p.refunds || 0);
                          return (
                            <tr key={p.name}>
                              <td><span className="fin-rank">{i + 1}</span></td>
                              <td className="fin-product-name">{p.name}</td>
                              <td>{p.qty}</td>
                              <td style={{ color: "#48bb78", fontWeight: 700 }}>{fmt(p.revenue)}</td>
                              <td style={{ color: p.refunds > 0 ? "#f56565" : "#a0aec0" }}>{fmt(p.refunds || 0)}</td>
                              <td style={{ color: net >= 0 ? "#667eea" : "#f56565", fontWeight: 700 }}>{fmt(net)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Smart Insights */}
              <InsightPanel insights={insights} />

              {/* Export Options */}
              <div className="fin-section">
                <div className="fin-section-header"><FiDownload /> Export Reports</div>
                <div className="fin-export-grid">
                  {[
                    { label: "Monthly Summary", type: "monthly", icon: "📊" },
                    { label: "Profit & Loss", type: "profit_loss", icon: "💰" },
                    { label: "Refund Report", type: "refund", icon: "🔄" },
                    { label: "Expense Report", type: "expense", icon: "💸" },
                    { label: "Product Report", type: "product", icon: "📦" },
                  ].map((rpt) => (
                    <button
                      key={rpt.type}
                      className="fin-export-btn"
                      onClick={() => handleExport(rpt.type)}
                      disabled={exportLoading}
                    >
                      <span className="fin-export-icon">{rpt.icon}</span>
                      <span>{rpt.label}</span>
                      <FiDownload size={14} />
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ══════════════════════════════════════════════════════════
              TAB: TRANSACTIONS
          ══════════════════════════════════════════════════════════ */}
          {activeTab === "transactions" && (
            <div className="content-grid">
              {/* Add / Edit Form */}
              <div className="left-column">
                <div className="card" ref={formRef}>
                  <div className="card-header">
                    <h3>{editId ? "Edit Transaction" : "Add Transaction"}</h3>
                    {editId && (
                      <button className="btn-secondary" onClick={() => {
                        setForm({ ...EMPTY_FORM, reference: generateTransactionId() });
                        setEditId(null);
                      }}>
                        <FiX /> Cancel
                      </button>
                    )}
                  </div>
                  <form onSubmit={handleSubmit} className="finance-form">
                    {/* Type toggle */}
                    <div className="form-group">
                      <label>Type</label>
                      <div className="type-selector">
                        {["Income", "Expense", "Refund"].map((t) => (
                          <button
                            key={t}
                            type="button"
                            className={`type-btn ${form.type === t ? `active ${t.toLowerCase()}` : ""}`}
                            onClick={() => setForm({ ...form, type: t, category: categoriesForType(t)[0] })}
                          >
                            {t === "Income" ? <FiTrendingUp /> : t === "Expense" ? <FiTrendingDown /> : <FiRefreshCw />}
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Amount (Rs.) *</label>
                        <input name="amount" type="number" placeholder="0.00" value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: e.target.value })} required step="0.01" min="0.01" />
                      </div>
                      <div className="form-group">
                        <label>Date *</label>
                        <input name="date" type="date" value={form.date}
                          onChange={(e) => setForm({ ...form, date: e.target.value })}
                          max={new Date().toISOString().slice(0, 10)} required />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label>Category *</label>
                        <select name="category" value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value })} className="category-select">
                          {categoriesForType(form.type).map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Payment Method *</label>
                        <select name="paymentMethod" value={form.paymentMethod}
                          onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="category-select">
                          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Description * <small>(min 5 chars)</small></label>
                      <textarea name="description" placeholder="Describe this transaction..." value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
                    </div>

                    <div className="form-group">
                      <label>Notes <small>(optional)</small></label>
                      <textarea name="notes" placeholder="Additional notes..." value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
                    </div>

                    <button type="submit" className="btn-save" disabled={submitting}>
                      <FiSave /> {submitting ? "Saving..." : editId ? "Update Transaction" : "Add Transaction"}
                    </button>
                  </form>
                </div>
              </div>

              {/* Transactions Table */}
              <div className="right-column">
                <div className="card">
                  <div className="card-header">
                    <h3>All Transactions ({filteredEntries.length})</h3>
                    <div className="table-controls">
                      <select className="filter-select" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                        <option value="all">All Types</option>
                        <option value="Income">Income</option>
                        <option value="Expense">Expense</option>
                        <option value="Refund">Refund</option>
                      </select>
                      <select className="filter-select" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                        <option value="all">All Categories</option>
                        {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  {loading ? (
                    <div className="loading-state"><div className="spinner" /><p>Loading...</p></div>
                  ) : filteredEntries.length === 0 ? (
                    <div className="empty-state"><FiDollarSign size={48} /><h4>No transactions found</h4><p>Add your first transaction or adjust filters.</p></div>
                  ) : (
                    <div className="finance-table-container">
                      <table className="finance-table">
                        <thead>
                          <tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Method</th><th>Amount</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                          {filteredEntries.map((e) => (
                            <tr key={e._id}>
                              <td><div className="date-cell"><FiCalendar /><span>{formatDate(e.date)}</span></div></td>
                              <td><span className={`type-badge ${e.type.toLowerCase()}`}>{e.type}</span></td>
                              <td><span className="category-tag">{e.category || "—"}</span></td>
                              <td className="description-cell" title={e.description}>{e.description}</td>
                              <td><span style={{ fontSize: 12, color: "#718096" }}>{e.paymentMethod || "—"}</span></td>
                              <td>
                                <span className={`amount-cell ${e.type.toLowerCase()}`}>
                                  {e.type === "Income" ? "+" : "-"}{fmt(e.amount)}
                                </span>
                              </td>
                              <td>
                                <div className="action-buttons">
                                  <button onClick={() => handleEdit(e)} className="btn-edit" title="Edit"><FiEdit /></button>
                                  <button onClick={() => handleDelete(e._id)} className="btn-delete" title="Delete"
                                    disabled={deletingId === e._id}><FiTrash2 /></button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {filteredEntries.length > 0 && (
                    <div className="table-footer">
                      <div className="table-info">Showing {filteredEntries.length} of {entries.length} transactions</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════
              TAB: BUDGET
          ══════════════════════════════════════════════════════════ */}
          {activeTab === "budget" && (
            <div className="fin-budget-tab">
              {/* Month picker */}
              <div className="card budget-tracker-card">
                <div className="card-header budget-tracker-header">
                  <div>
                    <h3>Monthly Budget &amp; Targets</h3>
                    <p className="budget-subtitle">Set expense budget and profit target for each month</p>
                  </div>
                  <div className="month-picker-wrap">
                    <label htmlFor="bMonth">Month</label>
                    <input id="bMonth" type="month" value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)} />
                  </div>
                </div>

                <form className="budget-form" onSubmit={handleBudgetSubmit}>
                  <div className="form-group">
                    <label>Monthly Expense Budget (Rs.)</label>
                    <input name="budgetAmount" type="number" min="0" step="0.01"
                      value={budgetForm.budgetAmount}
                      onChange={(e) => setBudgetForm({ ...budgetForm, budgetAmount: e.target.value })}
                      placeholder="e.g. 50000" />
                  </div>
                  <div className="form-group">
                    <label>Monthly Profit Target (Rs.)</label>
                    <input name="targetProfit" type="number" min="0" step="0.01"
                      value={budgetForm.targetProfit}
                      onChange={(e) => setBudgetForm({ ...budgetForm, targetProfit: e.target.value })}
                      placeholder="e.g. 20000" />
                  </div>
                  <button type="submit" className="btn-save" disabled={savingBudget}>
                    <FiSave /> {savingBudget ? "Saving..." : "Save Budget"}
                  </button>
                </form>

                {budgetAlerts && (
                  <div className="budget-status-grid">
                    {[
                      { label: "Budget Amount", value: fmt(budgetAlerts.budgetAmount) },
                      { label: "Total Expenses", value: fmt(budgetAlerts.totalExpenses) },
                      { label: "Remaining", value: fmt(budgetAlerts.remaining) },
                      { label: "Used", value: `${budgetAlerts.usedPercent}%` },
                      { label: "Total Revenue", value: fmt(budgetAlerts.totalRevenue) },
                      { label: "Net Profit", value: fmt(budgetAlerts.netProfit) },
                    ].map((m) => (
                      <div key={m.label} className="budget-metric">
                        <span>{m.label}</span>
                        <strong>{m.value}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <BudgetBanner budget={budgetAlerts} />

                {budgetAlerts?.categoryAlerts?.length > 0 && (
                  <div>
                    <h4 style={{ margin: "16px 0 8px", fontSize: 14, color: "#4a5568" }}>Category Alerts</h4>
                    {budgetAlerts.categoryAlerts.map((a) => (
                      <div key={a.category} className={`budget-alert ${a.level === "exceeded" ? "danger" : "pending"}`}>
                        <FiAlertTriangle /> {a.message} — spent {fmt(a.spent)} / {fmt(a.budget)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════
              TAB: AUDIT TRAIL
          ══════════════════════════════════════════════════════════ */}
          {activeTab === "audit" && (
            <div className="card">
              <div className="card-header">
                <h3><FiShield style={{ marginRight: 8 }} />Finance Audit Trail</h3>
                <span style={{ fontSize: 12, color: "#718096" }}>All admin finance actions are logged here</span>
              </div>
              {auditLogs.length === 0 ? (
                <div className="empty-state"><FiShield size={48} /><h4>No audit entries yet</h4><p>Actions will appear here as transactions are added, edited, or deleted.</p></div>
              ) : (
                <div className="finance-table-container">
                  <table className="finance-table">
                    <thead>
                      <tr><th>Timestamp</th><th>Action</th><th>Type</th><th>Performed By</th><th>Note</th></tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log) => {
                        const actionColors = { create: "#48bb78", update: "#667eea", delete: "#f56565", export: "#ed8936", budget_set: "#9f7aea", budget_delete: "#f56565" };
                        return (
                          <tr key={log._id}>
                            <td style={{ fontSize: 12 }}>{new Date(log.createdAt).toLocaleString("en-LK")}</td>
                            <td>
                              <span style={{ background: `${actionColors[log.action]}22`, color: actionColors[log.action], borderRadius: 6, padding: "2px 10px", fontSize: 12, fontWeight: 700, textTransform: "capitalize" }}>
                                {log.action?.replace("_", " ")}
                              </span>
                            </td>
                            <td style={{ fontSize: 12, color: "#718096" }}>{log.entityType}</td>
                            <td style={{ fontWeight: 600, fontSize: 13 }}>{log.performedBy}</td>
                            <td className="description-cell" style={{ maxWidth: 300 }}>{log.note || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}