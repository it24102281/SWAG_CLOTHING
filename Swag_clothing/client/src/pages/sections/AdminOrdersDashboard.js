import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiArchive,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiCopy,
  FiDownload,
  FiEye,
  FiFileText,
  FiFilter,
  FiMail,
  FiMapPin,
  FiMessageSquare,
  FiPackage,
  FiPhone,
  FiPrinter,
  FiRefreshCw,
  FiSearch,
  FiShield,
  FiShoppingBag,
  FiTag,
  FiTrash2,
  FiTruck,
  FiUser,
  FiX,
  FiZap,
} from "react-icons/fi";
import { ordersApi } from "../../services/ordersApi";

const DEFAULT_LIMIT = 10;

const STATUS_STYLES = {
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Confirmed: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  Processing: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  Shipped: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  "Out for Delivery": "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200",
  Delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Cancelled: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
};

const PAYMENT_STYLES = {
  Paid: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  Pending: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  Failed: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  COD: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
  Refunded: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
};

const TRACKING_STYLES = {
  Placed: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  Confirmed: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  Processing: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  Shipped: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  "Out for Delivery": "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200",
  Delivered: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { dateStyle: "medium" });
};

const normalizeOrderStatus = (order) => order?.orderStatus || order?.status || "Pending";
const normalizePaymentStatus = (order) => {
  if (String(order?.paymentMethod || "").toUpperCase() === "COD") {
    return "Pending";
  }
  return order?.paymentStatus || "Pending";
};
const normalizeTrackingStatus = (order) => order?.trackingStatus || "Placed";

const getStatusStyle = (status) => STATUS_STYLES[status] || STATUS_STYLES.Pending;
const getPaymentStyle = (status) => PAYMENT_STYLES[status] || PAYMENT_STYLES.Pending;

const safeArray = (value) => (Array.isArray(value) ? value : []);

const statusOptions = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const paymentOptions = ["Paid", "Pending", "Failed", "Refunded"];
const trackingOptions = ["Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];

const buttonBase = "inline-flex h-9 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all duration-200";
const primaryButtonBase = `${buttonBase} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`;
const secondaryButtonBase = `${buttonBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const dangerButtonBase = `${buttonBase} border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100`;
const ghostButtonBase = `${buttonBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const menuItemBase = "flex h-9 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-all duration-200";
const fieldBase = "h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition-all duration-200 focus:border-slate-400 focus:ring-0";
const selectBase = `${fieldBase} appearance-none`;
const tableCellBase = "px-6 py-4 align-middle";
const tableHeadBase = "px-6 py-4 text-left align-middle";
const rowActionMenuWidth = "w-52";

const defaultFilters = {
  search: "",
  status: "all",
  payment: "all",
  from: "",
  to: "",
  highValue: false,
  delayed: false,
  sortBy: "createdAt",
  sortOrder: "desc",
  limit: DEFAULT_LIMIT,
};

function Badge({ children, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${className}`}>
      {children}
    </span>
  );
}

function StatCard({ icon, label, value, subtext, accent = "from-slate-900 to-slate-700" }) {
  return (
    <div className="relative h-[130px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_50px_rgba(15,23,42,0.12)]">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${accent}`} />
      <div className="flex h-full items-start justify-between gap-4">
        <div className="flex h-full flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</h3>
          </div>
          {subtext && <p className="text-sm text-slate-500">{subtext}</p>}
        </div>
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-sm shadow-slate-900/20">
          {icon}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, icon }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
      <div className="mt-0.5 text-slate-500">{icon}</div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-sm font-medium text-slate-900">{value || "—"}</p>
      </div>
    </div>
  );
}

function ActionMenu({ order, onView, onInvoice, onCancel, onRefund, onDelete, onExport, isOpen, onToggle }) {
  return (
    <div 
      className="relative" 
      data-action-menu
      onMouseEnter={() => !isOpen && onToggle()}
      onMouseLeave={() => isOpen && onToggle()}
    >
      <button
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-all duration-200 hover:bg-slate-50 hover:text-slate-900"
        aria-label={`Open actions for ${order.orderId || order._id}`}
        aria-expanded={isOpen}
      >
        <span style={{ fontSize: "16px", fontWeight: "bold", color: "#2d3748" }}>⚙️</span>
      </button>

      {isOpen && (
        <div className={`absolute right-0 top-full z-20 mt-1 ${rowActionMenuWidth} rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_20px_60px_rgba(15,23,42,0.12)]`}>
          <button type="button" onClick={onView} className={`${menuItemBase} text-slate-700 hover:bg-slate-50 hover:text-slate-950`}>
            <FiEye className="h-4 w-4" /> View
          </button>
          <button type="button" onClick={onInvoice} className={`${menuItemBase} text-slate-700 hover:bg-slate-50 hover:text-slate-950`}>
            <FiPrinter className="h-4 w-4" /> Invoice
          </button>
          <button type="button" onClick={onCancel} className={`${menuItemBase} text-slate-700 hover:bg-slate-50 hover:text-slate-950`}>
            <FiX className="h-4 w-4" /> Cancel
          </button>
          <button type="button" onClick={onRefund} className={`${menuItemBase} text-slate-700 hover:bg-slate-50 hover:text-slate-950`}>
            <FiRefreshCw className="h-4 w-4" /> Refund
          </button>
          <button type="button" onClick={onExport} className={`${menuItemBase} text-slate-700 hover:bg-slate-50 hover:text-slate-950`}>
            <FiDownload className="h-4 w-4" /> Export CSV
          </button>
          <button type="button" onClick={onDelete} className={`${menuItemBase} text-rose-700 hover:bg-rose-50`}>
            <FiTrash2 className="h-4 w-4" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersDashboard() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1, page: 1, limit: DEFAULT_LIMIT });
  const [filters, setFilters] = useState(defaultFilters);
  const [selectedIds, setSelectedIds] = useState([]);
  const [drawerOrder, setDrawerOrder] = useState(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerNote, setDrawerNote] = useState("");
  const [bulkStatus, setBulkStatus] = useState("Processing");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const [openPaymentMenuId, setOpenPaymentMenuId] = useState(null);
  const [copyToast, setCopyToast] = useState("");
  const [, setActionLoading] = useState(false);
  const refreshTimer = useRef(null);

  const fetchDashboard = useCallback(async ({ background = false } = {}) => {
    if (background) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [ordersResponse, statsResponse] = await Promise.all([
        ordersApi.list({
          search: filters.search,
          status: filters.status,
          payment: filters.payment,
          from: filters.from,
          to: filters.to,
          highValue: filters.highValue,
          delayed: filters.delayed,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
          page,
          limit: filters.limit,
        }),
        ordersApi.stats(),
      ]);

      const orderList = safeArray(ordersResponse?.orders || ordersResponse?.data || ordersResponse);
      const pageInfo = ordersResponse?.pagination || { total: orderList.length, pages: 1, page, limit: filters.limit };

      setOrders(orderList);
      setPagination(pageInfo);
      setStats(statsResponse || null);
      setLastUpdated(new Date());
      setSelectedIds((current) => current.filter((id) => orderList.some((order) => order._id === id)));
    } catch (error) {
      console.error("Failed to load orders dashboard", error);
      setOrders([]);
      setStats(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchDashboard({ background: false });

    refreshTimer.current = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDashboard({ background: true });
      }
    }, 30000);

    return () => {
      if (refreshTimer.current) {
        clearInterval(refreshTimer.current);
      }
    };
  }, [fetchDashboard]);

  useEffect(() => {
    const handleDismissMenus = (event) => {
      if (event.key === "Escape") {
        setOpenActionMenuId(null);
        setOpenPaymentMenuId(null);
        return;
      }

      if (!event.target.closest?.("[data-action-menu]") && !event.target.closest?.("[data-payment-menu]")) {
        setOpenActionMenuId(null);
        setOpenPaymentMenuId(null);
      }
    };

    document.addEventListener("mousedown", handleDismissMenus);
    document.addEventListener("keydown", handleDismissMenus);

    return () => {
      document.removeEventListener("mousedown", handleDismissMenus);
      document.removeEventListener("keydown", handleDismissMenus);
    };
  }, []);

  const statsCards = useMemo(() => {
    const counts = stats?.statusCounts || {};
    const revenue = stats?.revenue || 0;

    return [
      { label: "Total Orders", value: stats?.totalOrders ?? pagination.total ?? 0, icon: <FiShoppingBag className="h-5 w-5" />, accent: "from-sky-500 to-cyan-400" },
      { label: "Pending", value: counts.Pending ?? 0, icon: <FiClock className="h-5 w-5" />, accent: "from-amber-500 to-orange-400" },
      { label: "Processing", value: counts.Processing ?? 0, icon: <FiZap className="h-5 w-5" />, accent: "from-indigo-500 to-violet-400" },
      { label: "Shipped", value: counts.Shipped ?? 0, icon: <FiTruck className="h-5 w-5" />, accent: "from-blue-500 to-sky-400" },
      { label: "Delivered", value: counts.Delivered ?? 0, icon: <FiCheckCircle className="h-5 w-5" />, accent: "from-emerald-500 to-lime-400" },
      { label: "Cancelled", value: counts.Cancelled ?? 0, icon: <FiX className="h-5 w-5" />, accent: "from-rose-500 to-pink-400" },
      { label: "Revenue", value: formatCurrency(revenue), icon: <FiTag className="h-5 w-5" />, accent: "from-slate-900 to-slate-700", subtext: "All-time order revenue" },
    ];
  }, [pagination.total, stats]);

  const selectedCount = selectedIds.length;

  const toggleSelected = (orderId) => {
    setSelectedIds((current) =>
      current.includes(orderId)
        ? current.filter((id) => id !== orderId)
        : [...current, orderId]
    );
  };

  const toggleSelectAll = () => {
    const idsOnPage = orders.map((order) => order._id);
    const allSelected = idsOnPage.length > 0 && idsOnPage.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? selectedIds.filter((id) => !idsOnPage.includes(id)) : Array.from(new Set([...selectedIds, ...idsOnPage])));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    setPage(1);
  };

  const onFilterChange = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
    setPage(1);
  };

  const loadOrderDetails = async (orderId) => {
    setDrawerLoading(true);
    try {
      const order = await ordersApi.getById(orderId);
      setDrawerOrder(order);
      setDrawerNote("");
    } catch (error) {
      console.error("Failed to load order details", error);
    } finally {
      setDrawerLoading(false);
    }
  };

  const openDrawer = async (order) => {
    setDrawerOrder(order);
    await loadOrderDetails(order._id);
  };

  const mutateThenRefresh = async (fn) => {
    try {
      setActionLoading(true);
      await fn();
      await fetchDashboard({ background: false });
      if (drawerOrder?._id) {
        const updated = await ordersApi.getById(drawerOrder._id);
        setDrawerOrder(updated);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickStatusUpdate = async (orderId, status) => {
    if (!orderId || !status) return;
    await mutateThenRefresh(() => ordersApi.updateStatus(orderId, status));
  };

  const handleQuickPaymentUpdate = async (orderId, paymentStatus) => {
    if (!orderId || !paymentStatus) return;
    await mutateThenRefresh(() => ordersApi.updatePayment(orderId, paymentStatus));
  };

  const handleQuickTrackingUpdate = async (orderId, trackingStatus) => {
    if (!orderId || !trackingStatus) return;
    await mutateThenRefresh(() => ordersApi.updateTracking(orderId, trackingStatus));
  };

  const handleAddNote = async () => {
    const note = drawerNote.trim();
    if (!drawerOrder?._id || !note) return;
    await mutateThenRefresh(() => ordersApi.addNote(drawerOrder._id, note, "admin"));
    setDrawerNote("");
  };

  const handleDeleteOrder = async (orderId) => {
    if (!orderId) return;
    if (!window.confirm("Delete this order? This action cannot be undone.")) return;
    await mutateThenRefresh(() => ordersApi.remove(orderId));
    if (drawerOrder?._id === orderId) {
      setDrawerOrder(null);
    }
  };

  const handleBulkUpdate = async () => {
    if (!selectedIds.length) return;
    await mutateThenRefresh(() => ordersApi.bulkUpdate({ orderIds: selectedIds, status: bulkStatus }));
    setSelectedIds([]);
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`Delete ${selectedIds.length} orders?`)) return;
    await mutateThenRefresh(() => ordersApi.bulkUpdate({ orderIds: selectedIds, delete: true }));
    setSelectedIds([]);
  };

  const currentPageSelectedAll = orders.length > 0 && orders.every((order) => selectedIds.includes(order._id));

  const selectedOrders = orders.filter((order) => selectedIds.includes(order._id));

  const selectedOrdersTotal = selectedOrders.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);

  const exportCsv = () => {
    const url = ordersApi.exportCsvUrl({
      search: filters.search,
      status: filters.status,
      payment: filters.payment,
      from: filters.from,
      to: filters.to,
      highValue: filters.highValue,
      delayed: filters.delayed,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const openInvoice = (orderId) => {
    window.open(ordersApi.invoiceUrl(orderId), "_blank", "noopener,noreferrer");
  };

  const copyOrderId = async (orderId) => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopyToast("Order ID copied");
      window.clearTimeout(window.__adminOrdersToastTimer);
      window.__adminOrdersToastTimer = window.setTimeout(() => setCopyToast(""), 1800);
    } catch (error) {
      console.error("Failed to copy order ID", error);
    }
  };

  const drawerItems = safeArray(drawerOrder?.items);
  const drawerHistory = safeArray(drawerOrder?.statusHistory);
  const drawerTrackingHistory = safeArray(drawerOrder?.trackingHistory);
  const drawerNotes = safeArray(drawerOrder?.adminNotes);
  const drawerTags = safeArray(drawerOrder?.priorityTags);
  const delayedDays = Number(drawerOrder?.delayDays) || 0;

  return (
    <div className="relative min-h-[calc(100vh-120px)] px-6 py-4">
      {copyToast ? (
        <div className="fixed right-6 top-6 z-50 rounded-2xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-lg">
          {copyToast}
        </div>
      ) : null}

      <div className="mb-6 flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white">
              <FiShield className="h-3.5 w-3.5" /> Admin Orders Command Center
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              Premium Orders Management
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-slate-500">
              Search, filter, triage, and act on every order from one fast dashboard connected directly to your backend APIs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => fetchDashboard({ background: false })}
              className={primaryButtonBase}
            >
              <FiRefreshCw className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
            <button
              onClick={exportCsv}
              className={secondaryButtonBase}
            >
              <FiDownload /> Export CSV
            </button>
            <button
              onClick={() => selectedIds.length && handleBulkDelete()}
              className={`${dangerButtonBase} disabled:cursor-not-allowed disabled:opacity-50`}
              disabled={!selectedIds.length}
            >
              <FiTrash2 /> Delete Selected
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-5">
            <FiSearch className="text-slate-400" />
            <input
              value={filters.search}
              onChange={(e) => onFilterChange("search", e.target.value)}
              placeholder="Search by Order ID, name, phone, email, or product"
              className="h-12 w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <select value={filters.status} onChange={(e) => onFilterChange("status", e.target.value)} className={selectBase}>
              <option value="all">All statuses</option>
              {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>

            <select value={filters.payment} onChange={(e) => onFilterChange("payment", e.target.value)} className={selectBase}>
              <option value="all">All payments</option>
              {paymentOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>

            <select value={filters.sortBy} onChange={(e) => onFilterChange("sortBy", e.target.value)} className={selectBase}>
              <option value="createdAt">Newest</option>
              <option value="updatedAt">Last updated</option>
              <option value="totalAmount">Total amount</option>
              <option value="orderId">Order ID</option>
              <option value="customerName">Customer</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-4">
          <input type="date" value={filters.from} onChange={(e) => onFilterChange("from", e.target.value)} className={fieldBase} />
          <input type="date" value={filters.to} onChange={(e) => onFilterChange("to", e.target.value)} className={fieldBase} />
            <select value={filters.sortOrder} onChange={(e) => onFilterChange("sortOrder", e.target.value)} className={selectBase}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          <button onClick={resetFilters} className={secondaryButtonBase}>
              Clear
            </button>
          </div>

        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => onFilterChange("highValue", !filters.highValue)}
            className={`${buttonBase} ${filters.highValue ? "border border-slate-900 bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            <FiTag /> High value
          </button>
          <button
            onClick={() => onFilterChange("delayed", !filters.delayed)}
            className={`${buttonBase} ${filters.delayed ? "border border-rose-600 bg-rose-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
          >
            <FiAlertTriangle /> Delayed
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        {statsCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      {selectedCount > 0 && (
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-sky-200 bg-sky-50/80 px-6 py-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-sky-900">{selectedCount} orders selected</p>
            <p className="text-xs text-sky-700">Combined total: {formatCurrency(selectedOrdersTotal)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className={selectBase}>
              {statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <button onClick={handleBulkUpdate} className={primaryButtonBase}>
              <FiArchive /> Update selected
            </button>
            <button onClick={handleBulkDelete} className={dangerButtonBase}>
              <FiTrash2 /> Delete selected
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Orders Table</h3>
            <p className="text-sm text-slate-500">Live data from your backend API with admin actions and smart order intelligence.</p>
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <FiFilter /> {pagination.total || 0} records
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1600px] table-fixed divide-y divide-slate-100">
            <thead className="bg-slate-50/80">
              <tr className="text-left text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                <th className={`${tableHeadBase} w-12`}>
                  <input type="checkbox" checked={currentPageSelectedAll} onChange={toggleSelectAll} className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400" />
                </th>
                <th className={`${tableHeadBase} w-[180px]`}>Order ID</th>
                <th className={`${tableHeadBase} min-w-[240px]`}>Customer</th>
                <th className={`${tableHeadBase} w-[100px]`}>Items</th>
                <th className={`${tableHeadBase} w-[140px]`}>Total</th>
                <th className={`${tableHeadBase} w-[180px]`}>Payment</th>
                <th className={`${tableHeadBase} w-[180px]`}>Status</th>
                <th className={`${tableHeadBase} w-[140px]`}>Date</th>
                <th className={`${tableHeadBase} w-[200px] text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan="9" className="px-6 py-16 text-center text-sm text-slate-500">Loading orders...</td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-16 text-center text-sm text-slate-500">No orders match the current filters.</td>
                </tr>
              ) : (
                orders.map((order) => {
                  const status = normalizeOrderStatus(order);
                  const paymentStatus = normalizePaymentStatus(order);
                  const itemCount = safeArray(order.items).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
                  const customerSummary = order.customerSummary || {};
                  const actionMenuOpen = openActionMenuId === order._id;

                  return (
                    <tr key={order._id} className="align-middle transition hover:bg-gray-50">
                      <td className={tableCellBase}>
                        <input type="checkbox" checked={selectedIds.includes(order._id)} onChange={() => toggleSelected(order._id)} className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-400" />
                      </td>
                      <td className={tableCellBase}>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <p className="font-mono text-sm font-bold tracking-wide text-slate-900">{order.orderId || order._id?.slice(-8)?.toUpperCase()}</p>
                            <button
                              type="button"
                              onClick={() => copyOrderId(order.orderId || order._id)}
                              className="inline-flex h-5 w-5 items-center justify-center rounded-md border-0 bg-transparent p-0 text-slate-400 transition-all duration-200 hover:bg-transparent hover:text-slate-900 hover:scale-105"
                              title="Copy order ID"
                              aria-label="Copy order ID"
                            >
                              <FiCopy className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {safeArray(order.priorityTags).map((tag) => (
                              <Badge key={tag} className="bg-slate-100 text-slate-700 ring-1 ring-slate-200">{tag}</Badge>
                            ))}
                          </div>
                          {order.isDelayed ? <p className="text-xs font-semibold text-rose-600">Delayed by {order.delayDays} days</p> : null}
                        </div>
                      </td>
                      <td className={tableCellBase}>
                        <div className="space-y-1">
                          <p className="text-base font-semibold text-slate-900">{order.customerName}</p>
                          <p className="text-sm text-slate-500">{order.customerEmail}</p>
                          <p className="text-sm text-slate-500">{order.customerPhone}</p>
                          <p className="text-xs text-slate-400">{customerSummary.totalOrders || 1} orders · {formatCurrency(customerSummary.totalSpent || order.totalAmount)}</p>
                        </div>
                      </td>
                      <td className={`${tableCellBase} w-[100px]`}>
                        <div className="space-y-1 text-sm text-slate-600">
                          <p className="text-base font-semibold text-slate-900">{itemCount} units</p>
                          <p>{safeArray(order.items).length} product(s)</p>
                          <p className="max-w-[220px] truncate text-xs text-slate-400">{safeArray(order.items).map((item) => item.productName).join(", ")}</p>
                        </div>
                      </td>
                      <td className={`${tableCellBase} w-[140px]`}>
                        <p className="text-base font-semibold text-slate-900">{formatCurrency(order.totalAmount)}</p>
                      </td>
                      <td className={`${tableCellBase} w-[180px]`}>
                        <div className="relative inline-flex flex-col gap-2" data-payment-menu>
                          <button
                            type="button"
                            onClick={() => setOpenPaymentMenuId((current) => (current === order._id ? null : order._id))}
                            className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${getPaymentStyle(paymentStatus)} hover:scale-[1.02]`}
                            aria-haspopup="menu"
                            aria-expanded={openPaymentMenuId === order._id}
                            title="Change payment status"
                          >
                            <span>{paymentStatus}</span>
                            <span className="text-[10px] leading-none text-current/70">▼</span>
                          </button>
                          {openPaymentMenuId === order._id ? (
                            <div className="absolute left-0 top-full z-30 mt-2 w-40 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1 shadow-xl">
                              {paymentOptions.map((option) => (
                                <button
                                  key={option}
                                  type="button"
                                  onClick={() => {
                                    setOpenPaymentMenuId(null);
                                    handleQuickPaymentUpdate(order._id, option);
                                  }}
                                  className={`flex w-full items-center rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 ${option === paymentStatus ? "font-semibold text-slate-900" : "text-slate-600"}`}
                                >
                                  {option}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className={`${tableCellBase} w-[180px]`}>
                        <div className="flex flex-col gap-2">
                          <Badge className={`${getStatusStyle(status)} w-fit`}>{status}</Badge>
                          <select
                            value={status}
                            onChange={(e) => handleQuickStatusUpdate(order._id, e.target.value)}
                            className={fieldBase}
                          >
                            {statusOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </div>
                      </td>
                      <td className={`${tableCellBase} w-[140px] text-sm text-slate-600`}>{formatDate(order.createdAt)}</td>
                      <td className={`${tableCellBase} w-[200px]`}>
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => openDrawer(order)} className={primaryButtonBase}>
                            <FiEye className="h-4 w-4" /> View
                          </button>
                          <ActionMenu
                            order={order}
                            isOpen={actionMenuOpen}
                            onToggle={() => setOpenActionMenuId((current) => (current === order._id ? null : order._id))}
                            onView={() => {
                              setOpenActionMenuId(null);
                              openDrawer(order);
                            }}
                            onInvoice={() => {
                              setOpenActionMenuId(null);
                              openInvoice(order._id);
                            }}
                            onCancel={() => {
                              setOpenActionMenuId(null);
                              handleQuickStatusUpdate(order._id, "Cancelled");
                            }}
                            onRefund={() => {
                              setOpenActionMenuId(null);
                              handleQuickPaymentUpdate(order._id, "Refunded");
                            }}
                            onDelete={() => {
                              setOpenActionMenuId(null);
                              handleDeleteOrder(order._id);
                            }}
                            onExport={() => setOpenActionMenuId(null)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-100 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-slate-500">
            Showing {(pagination.page - 1) * pagination.limit + 1 || 0} to {Math.min(pagination.page * pagination.limit, pagination.total) || 0} of {pagination.total || 0} orders
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setPage((current) => Math.max(current - 1, 1))}
              disabled={page <= 1}
              className={`${secondaryButtonBase} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <FiChevronLeft /> Prev
            </button>
            <div className="inline-flex h-9 items-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">
              Page {pagination.page || page} of {pagination.pages || 1}
            </div>
            <button
              onClick={() => setPage((current) => Math.min(current + 1, pagination.pages || 1))}
              disabled={page >= (pagination.pages || 1)}
              className={`${secondaryButtonBase} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              Next <FiChevronRight />
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={() => setDrawerOrder(null)}
        className={`fixed inset-0 z-40 bg-slate-950/40 transition ${drawerOrder ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"}`}
        aria-label="Close order drawer"
      />

      <aside
        className={`fixed right-0 top-0 z-50 h-full w-full max-w-xl overflow-y-auto border-l border-slate-200 bg-white shadow-[0_25px_80px_rgba(15,23,42,0.2)] transition-transform duration-300 ${drawerOrder ? "translate-x-0" : "translate-x-full"}`}
      >
        {drawerOrder && (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  <FiFileText /> Order Details Drawer
                </div>
                <h3 className="text-xl font-bold text-slate-950">{drawerOrder.orderId || drawerOrder._id}</h3>
                <p className="mt-1 text-sm text-slate-500">Last updated {formatDateTime(drawerOrder.updatedAt)}</p>
              </div>
              <button onClick={() => setDrawerOrder(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition-all duration-200 hover:bg-slate-50 hover:text-slate-900">
                <FiX className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 px-6 py-4">
              {drawerLoading ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-8 text-center text-sm text-slate-500">Loading order details...</div>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <DetailRow label="Customer" value={drawerOrder.customerName} icon={<FiUser />} />
                    <DetailRow label="Email" value={drawerOrder.customerEmail} icon={<FiMail />} />
                    <DetailRow label="Phone" value={drawerOrder.customerPhone} icon={<FiPhone />} />
                    <DetailRow label="Payment" value={normalizePaymentStatus(drawerOrder)} icon={<FiTag />} />
                    <DetailRow label="Status" value={drawerOrder.orderStatus} icon={<FiTruck />} />
                    <DetailRow label="Tracking" value={normalizeTrackingStatus(drawerOrder)} icon={<FiRefreshCw />} />
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold uppercase tracking-[0.2em] text-slate-500">Shipping Address</h4>
                        <p className="mt-2 text-sm font-medium text-slate-900">{drawerOrder.shippingAddress}</p>
                      </div>
                      <FiMapPin className="text-slate-400" />
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-3">
                      <DetailRow label="Expected Delivery" value={formatDate(drawerOrder.expectedDeliveryDate)} icon={<FiClock />} />
                      <DetailRow label="Delivered On" value={formatDate(drawerOrder.deliveredDate)} icon={<FiCheckCircle />} />
                      <DetailRow label="Delay" value={drawerOrder.isDelayed ? `${delayedDays} days` : "On track"} icon={<FiAlertTriangle />} />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-950">Products</h4>
                      <Badge className={getStatusStyle(drawerOrder.orderStatus)}>{drawerOrder.orderStatus}</Badge>
                    </div>
                    <div className="space-y-4">
                      {drawerItems.map((item, index) => (
                        <div key={`${item.productName || 'item'}-${index}`} className="flex gap-4 rounded-2xl border border-slate-200 px-4 py-3">
                          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
                            {item.image ? <img src={item.image} alt={item.productName} className="h-full w-full object-cover" /> : <FiPackage className="text-slate-400" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="truncate font-semibold text-slate-900">{item.productName}</p>
                                <p className="text-xs text-slate-500">Size {item.size || "—"} · Color {item.color || "—"}</p>
                              </div>
                              <p className="font-bold text-slate-900">{formatCurrency(item.price)}</p>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                              <span>Qty {item.quantity}</span>
                              <span>Line total {formatCurrency((Number(item.price) || 0) * (Number(item.quantity) || 0))}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order Total</p>
                      <p className="mt-1 text-xl font-black text-slate-950">{formatCurrency(drawerOrder.totalAmount)}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Priority Tags</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {drawerTags.length ? drawerTags.map((tag) => <Badge key={tag} className="bg-white text-slate-700 ring-1 ring-slate-200">{tag}</Badge>) : <span className="text-sm text-slate-500">No tags</span>}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Timeline</p>
                      <p className="mt-1 text-sm font-medium text-slate-900">{drawerHistory.length} status event(s)</p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-950">Tracking Status</h4>
                      <FiTruck className="text-slate-400" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                      <div>
                        <p className="text-sm text-slate-500">Current tracking stage: {normalizeTrackingStatus(drawerOrder)}</p>
                        <select
                          value={normalizeTrackingStatus(drawerOrder)}
                          onChange={(e) => handleQuickTrackingUpdate(drawerOrder._id, e.target.value)}
                          className={`${fieldBase} mt-2 max-w-md`}
                        >
                          <option value="Placed" disabled>Placed</option>
                          {trackingOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </div>
                      <Badge className={`${TRACKING_STYLES[normalizeTrackingStatus(drawerOrder)] || TRACKING_STYLES.Placed} w-fit`}>
                        {normalizeTrackingStatus(drawerOrder)}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-950">Status History</h4>
                      <FiClock className="text-slate-400" />
                    </div>
                    <div className="space-y-4">
                      {drawerHistory.length ? drawerHistory.map((entry, index) => (
                        <div key={`${entry.newStatus}-${index}`} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                          <div className="mt-1 h-2.5 w-2.5 rounded-full bg-slate-900" />
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{entry.oldStatus} → {entry.newStatus}</p>
                            <p className="text-xs text-slate-500">by {entry.changedBy || "admin"} · {formatDateTime(entry.changedAt)}</p>
                          </div>
                        </div>
                      )) : <p className="text-sm text-slate-500">No history yet.</p>}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-950">Tracking History</h4>
                      <FiRefreshCw className="text-slate-400" />
                    </div>
                    <div className="space-y-4">
                      {drawerTrackingHistory.length ? drawerTrackingHistory.map((entry, index) => (
                        <div key={`${entry.status}-${index}`} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                          <div className="mt-1 h-2.5 w-2.5 rounded-full bg-slate-900" />
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{entry.status}</p>
                            <p className="text-xs text-slate-500">by {entry.updatedBy || "admin"} · {formatDateTime(entry.updatedAt)}</p>
                          </div>
                        </div>
                      )) : <p className="text-sm text-slate-500">No tracking history yet.</p>}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="text-base font-bold text-slate-950">Admin Notes</h4>
                      <FiMessageSquare className="text-slate-400" />
                    </div>
                    <div className="space-y-4">
                      {drawerNotes.length ? drawerNotes.map((note, index) => (
                        <div key={`${note.addedAt}-${index}`} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                          <p className="text-sm text-slate-900">{note.note}</p>
                          <p className="mt-1 text-xs text-slate-500">{note.addedBy || "admin"} · {formatDateTime(note.addedAt)}</p>
                        </div>
                      )) : <p className="text-sm text-slate-500">No notes added.</p>}
                    </div>

                    <div className="mt-4 space-y-4">
                      <textarea
                        value={drawerNote}
                        onChange={(e) => setDrawerNote(e.target.value)}
                        placeholder="Add an admin note..."
                        className="min-h-24 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-slate-400"
                      />
                      <button onClick={handleAddNote} className={primaryButtonBase}>
                        <FiMessageSquare /> Save note
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <button onClick={() => openInvoice(drawerOrder._id)} className={primaryButtonBase}>
                      <FiPrinter /> Print invoice
                    </button>
                    <button onClick={() => handleQuickPaymentUpdate(drawerOrder._id, "Refunded")} className={ghostButtonBase}>
                      <FiRefreshCw /> Refund
                    </button>
                    <button onClick={() => handleQuickStatusUpdate(drawerOrder._id, "Cancelled")} className={dangerButtonBase}>
                      <FiX /> Cancel
                    </button>
                    <button onClick={() => handleDeleteOrder(drawerOrder._id)} className={dangerButtonBase}>
                      <FiTrash2 /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </aside>

      <div className="mt-4 flex items-center justify-between px-1 text-xs text-slate-500">
        <p>Last updated: {lastUpdated ? formatDateTime(lastUpdated) : "—"}</p>
        <p>{refreshing ? "Refreshing live data..." : "Auto refresh every 30s"}</p>
      </div>
    </div>
  );
}