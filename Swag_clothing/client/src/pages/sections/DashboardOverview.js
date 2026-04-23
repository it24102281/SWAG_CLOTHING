/**
 * DashboardOverview.js
 * Main dashboard overview for admin
 * Shows key metrics and quick stats without product listings
 */

import React, { useEffect, useState } from "react";
import {
  FiTrendingUp, FiShoppingCart, FiDollarSign, FiUsers,
  FiRefreshCw, FiCalendar
} from "react-icons/fi";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import "./DashboardOverview.css";

const INVENTORY_COLORS = ["#4f46e5", "#22c55e", "#f59e0b", "#ef4444"];
const USE_DEMO_DASHBOARD_DATA = true;

const currencyTickFormatter = (value) => `Rs ${Number(value || 0).toLocaleString()}`;

const currencyTooltipFormatter = (value) => `Rs ${Number(value || 0).toLocaleString()}`;

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (date) =>
  date.toLocaleDateString("en-US", {
    month: "short",
  });

const unwrapApiPayload = (payload) => {
  if (
    payload
    && typeof payload === "object"
    && Object.prototype.hasOwnProperty.call(payload, "data")
    && Object.prototype.hasOwnProperty.call(payload, "success")
    && Object.prototype.hasOwnProperty.call(payload, "statusCode")
  ) {
    return payload.data;
  }
  return payload;
};

const buildLastMonths = (count = 6) => {
  const months = [];
  const now = new Date();
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    months.push({
      key: monthKey(date),
      month: monthLabel(date),
      income: 0,
      outcome: 0,
    });
  }
  return months;
};

const getDemoDashboardStats = () => {
  const monthlyData = [
    { month: "Nov", income: 185000, outcome: 92000 },
    { month: "Dec", income: 264000, outcome: 126000 },
    { month: "Jan", income: 238000, outcome: 119500 },
    { month: "Feb", income: 312500, outcome: 141000 },
    { month: "Mar", income: 355000, outcome: 164500 },
    { month: "Apr", income: 402000, outcome: 173000 },
  ];

  const totalRevenue = monthlyData.reduce((sum, item) => sum + Number(item.income || 0), 0);
  const totalOutcome = monthlyData.reduce((sum, item) => sum + Number(item.outcome || 0), 0);

  return {
    totalOrders: 86,
    totalRevenue,
    totalUsers: 54,
    totalProducts: 39,
    recentOrders: [
      {
        _id: "demoord001",
        customerName: "Nethmi Perera",
        totalAmount: 12500,
        orderStatus: "Delivered",
        createdAt: "2026-04-03T10:20:00.000Z",
      },
      {
        _id: "demoord002",
        customerName: "Kasun Jayasekara",
        totalAmount: 8600,
        orderStatus: "Shipped",
        createdAt: "2026-04-02T14:12:00.000Z",
      },
      {
        _id: "demoord003",
        customerName: "Ishara Fernando",
        totalAmount: 17450,
        orderStatus: "Processing",
        createdAt: "2026-04-01T09:33:00.000Z",
      },
      {
        _id: "demoord004",
        customerName: "Tharushi Silva",
        totalAmount: 6400,
        orderStatus: "Pending",
        createdAt: "2026-03-31T19:05:00.000Z",
      },
      {
        _id: "demoord005",
        customerName: "Ravindu Wickramasinghe",
        totalAmount: 22900,
        orderStatus: "Delivered",
        createdAt: "2026-03-30T16:48:00.000Z",
      },
    ],
    monthlyData,
    inventoryDistribution: [
      { name: "In Stock", value: 26 },
      { name: "Low Stock", value: 9 },
      { name: "Out Of Stock", value: 4 },
    ],
    totalOutcome,
    balance: totalRevenue - totalOutcome,
  };
};

export default function DashboardOverview() {
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalUsers: 0,
    totalProducts: 0,
    recentOrders: [],
    monthlyData: [],
    inventoryDistribution: [],
    totalOutcome: 0,
    balance: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const fetchDashboardStats = async () => {
    setLoading(true);
    try {
      if (USE_DEMO_DASHBOARD_DATA) {
        setStats(getDemoDashboardStats());
        return;
      }

      const [orderSummaryRes, recentOrdersRes, usersRes, inventoryReportRes, financeAllDataRes] = await Promise.allSettled([
        (await import("axios")).default.get("/api/orders/stats/summary"),
        (await import("axios")).default.get("/api/orders", { params: { limit: 5, sortBy: "createdAt", sortOrder: "desc" } }),
        (await import("axios")).default.get("/api/users", { params: { limit: 1 } }),
        (await import("axios")).default.get("/api/clothes/report"),
        (await import("axios")).default.get("/api/finance/all-data"),
      ]);

      const orderSummaryPayload =
        orderSummaryRes.status === "fulfilled"
          ? unwrapApiPayload(orderSummaryRes.value.data) || {}
          : {};
      const recentOrdersPayload =
        recentOrdersRes.status === "fulfilled"
          ? unwrapApiPayload(recentOrdersRes.value.data) || {}
          : {};
      const usersPayload =
        usersRes.status === "fulfilled"
          ? unwrapApiPayload(usersRes.value.data) || {}
          : {};
      const inventoryReport =
        inventoryReportRes.status === "fulfilled"
          ? unwrapApiPayload(inventoryReportRes.value.data) || {}
          : {};
      const financePayload =
        financeAllDataRes.status === "fulfilled"
          ? unwrapApiPayload(financeAllDataRes.value.data) || {}
          : {};

      const recentOrders = Array.isArray(recentOrdersPayload.orders)
        ? recentOrdersPayload.orders
        : Array.isArray(recentOrdersPayload)
          ? recentOrdersPayload
          : [];
      const users = Array.isArray(usersPayload.data)
        ? usersPayload.data
        : Array.isArray(usersPayload.users)
          ? usersPayload.users
          : Array.isArray(usersPayload)
            ? usersPayload
            : [];

      const totalOrders = Number(orderSummaryPayload.totalOrders || 0);
      const totalRevenue = Number(orderSummaryPayload.revenue || 0);
      const totalUsers = Number(usersPayload.pagination?.total || usersPayload.total || users.length || 0);

      const totalProducts = Number(inventoryReport.totalProducts || 0);
      const outOfStockCount = Number(inventoryReport.outOfStockCount || 0);
      const lowStockCount = Number(inventoryReport.lowStockCount || 0);
      const lowStockOnly = Math.max(lowStockCount - outOfStockCount, 0);
      const inStockCount = Math.max(totalProducts - outOfStockCount - lowStockOnly, 0);
      const activeProducts = Math.max(totalProducts - outOfStockCount, 0);

      const inventoryDistribution = [
        { name: "In Stock", value: inStockCount },
        { name: "Low Stock", value: lowStockOnly },
        { name: "Out Of Stock", value: outOfStockCount },
      ];

      const transactions = Array.isArray(financePayload.transactions) ? financePayload.transactions : [];
      const totalOutcome = Number(
        financePayload.summary?.expenses
        || transactions
          .filter((item) => {
            const type = String(item.type || "").toLowerCase();
            return type === "expense" || type === "outcome" || type === "refund";
          })
          .reduce((sum, item) => sum + Number(item.amount || 0), 0)
      );

      const monthBuckets = buildLastMonths(6);
      const monthMap = monthBuckets.reduce((acc, item) => {
        acc[item.key] = item;
        return acc;
      }, {});

      transactions.forEach((item) => {
        if (!item?.date) {
          return;
        }

        const date = new Date(item.date);
        const key = monthKey(date);
        if (!monthMap[key]) {
          return;
        }

        const amount = Number(item.amount || 0);
        const normalizedType = String(item.type || "").toLowerCase();

        if (item.source === "order" && normalizedType === "order income") {
          monthMap[key].income += amount;
          return;
        }

        if (normalizedType === "income" || normalizedType.includes("income")) {
          monthMap[key].income += amount;
        }

        if (normalizedType === "expense" || normalizedType === "outcome" || normalizedType === "refund") {
          monthMap[key].outcome += amount;
        }
      });

      const monthlyData = monthBuckets.map((item) => ({
        month: item.month,
        income: Number(item.income.toFixed(2)),
        outcome: Number(item.outcome.toFixed(2)),
      }));

      setStats({
        totalOrders,
        totalRevenue,
        totalUsers,
        totalProducts: activeProducts,
        recentOrders: recentOrders,
        monthlyData,
        inventoryDistribution,
        totalOutcome,
        balance: totalRevenue - totalOutcome,
      });
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ icon, title, value, trend }) => (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-content">
        <h4>{title}</h4>
        <p className="stat-value">{value}</p>
        {trend && <span className="trend">{trend}</span>}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="dashboard-overview">
        <div className="loading">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="dashboard-overview">
      <div className="overview-header">
        <h2>Dashboard Overview</h2>
        <button onClick={fetchDashboardStats} className="refresh-btn">
          <FiRefreshCw /> Refresh
        </button>
      </div>

      {/* Key Metrics */}
      <div className="metrics-grid">
        <StatCard
          icon={<FiShoppingCart />}
          title="Total Orders"
          value={stats.totalOrders}
          trend={"+12% from last month"}
        />
        <StatCard
          icon={<FiDollarSign />}
          title="Total Revenue"
          value={`Rs ${stats.totalRevenue.toFixed(2)}`}
          trend={"+8% from last month"}
        />
        <StatCard
          icon={<FiUsers />}
          title="Total Customers"
          value={stats.totalUsers}
          trend={"+5% new customers"}
        />
        <StatCard
          icon={<FiTrendingUp />}
          title="Active Products"
          value={stats.totalProducts}
          trend={"Ready to sell"}
        />
      </div>

      <div className="dashboard-charts-grid">
        <section className="dashboard-chart-card">
          <div className="chart-card-header">
            <h3>Income vs Outcome</h3>
            <span className="chip">Last 6 Months</span>
          </div>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={stats.monthlyData} margin={{ top: 10, right: 20, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 12 }} />
                <YAxis tickFormatter={currencyTickFormatter} tick={{ fill: "#6b7280", fontSize: 12 }} width={80} />
                <Tooltip formatter={currencyTooltipFormatter} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="income"
                  stroke="#22c55e"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  name="Income"
                />
                <Line
                  type="monotone"
                  dataKey="outcome"
                  stroke="#ef4444"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  name="Outcome"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-kpis">
            <div>
              <span className="kpi-label">Total Income</span>
              <span className="kpi-value success">Rs {stats.totalRevenue.toLocaleString()}</span>
            </div>
            <div>
              <span className="kpi-label">Total Outcome</span>
              <span className="kpi-value danger">Rs {stats.totalOutcome.toLocaleString()}</span>
            </div>
            <div>
              <span className="kpi-label">Net Balance</span>
              <span className={`kpi-value ${stats.balance >= 0 ? "success" : "danger"}`}>
                Rs {stats.balance.toLocaleString()}
              </span>
            </div>
          </div>
        </section>

        <section className="dashboard-chart-card">
          <div className="chart-card-header">
            <h3>Inventory Product Breakdown</h3>
            <span className="chip">By Stock Status</span>
          </div>
          <div className="chart-wrapper">
            <ResponsiveContainer width="100%" height={320}>
              <PieChart>
                <Pie
                  data={stats.inventoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={110}
                  innerRadius={50}
                  paddingAngle={4}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {stats.inventoryDistribution.map((entry, index) => (
                    <Cell key={entry.name} fill={INVENTORY_COLORS[index % INVENTORY_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-kpis single-line">
            <span className="kpi-label">Total Inventory Products</span>
            <span className="kpi-value">{stats.totalProducts}</span>
          </div>
        </section>
      </div>

      {/* Recent Activity */}
      <div className="recent-activity">
        <h3>Recent Orders</h3>
        {stats.recentOrders.length === 0 ? (
          <div className="empty-state">No recent orders</div>
        ) : (
          <div className="recent-orders-container">
            <table className="activity-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Items</th>
                  <th>Total Amount</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map(order => (
                  <tr key={order._id}>
                    <td className="order-id">
                      <strong>{order.orderId || order._id?.slice(-6).toUpperCase()}</strong>
                    </td>
                    <td className="customer-name">
                      <span className="customer-avatar">{order.customerName?.charAt(0) || "?"}</span>
                      {order.customerName || "N/A"}
                    </td>
                    <td className="customer-contact">
                      <div className="contact-info">
                        <small>{order.customerEmail || "—"}</small>
                        <small>{order.customerPhone || "—"}</small>
                      </div>
                    </td>
                    <td className="items-count">
                      <span className="badge-info">{(order.items || []).length || 0} items</span>
                    </td>
                    <td className="amount">
                      <strong>Rs {(order.totalAmount?.toFixed(2) || "0.00")}</strong>
                    </td>
                    <td>
                      <span className={`badge payment-${(order.paymentStatus || "Pending").toLowerCase()}`}>
                        {order.paymentStatus || "Pending"}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${(order.orderStatus || order.status || "Pending").toLowerCase()}`}>
                        {order.orderStatus || order.status || "Pending"}
                      </span>
                    </td>
                    <td className="date">
                      {new Date(order.createdAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                      })}
                    </td>
                    <td className="action">
                      <a href={`/admin-dashboard/orders/${order._id}`} className="action-link" title="View Details">
                        View
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="info-box">
        <FiCalendar />
        <p>Use the sidebar navigation to access detailed management sections for Inventory, Orders, Finance, Reviews, and Offers.</p>
      </div>
    </div>
  );
}
