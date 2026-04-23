import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area, Legend, ResponsiveContainer
} from "recharts";
import {
  FiHome,
  FiPackage,
  FiShoppingCart,
  FiDollarSign,
  FiLogOut,
  FiBell,
  FiUser,
  FiSettings,
  FiTrendingUp,
  FiUsers,
  FiActivity,
  FiBarChart2,
  FiMenu
} from "react-icons/fi";
import "./Admin.css"; // We'll use the same CSS as Admin

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [monthlyOrders, setMonthlyOrders] = useState([]);
  const [monthlyFinancials, setMonthlyFinancials] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Only allow admin (hardcoded email)
  useEffect(() => {
    if (!user || user.email !== "admin@swag.com") {
      navigate("/auth");
    } else {
      loadDashboardData();
    }
    // eslint-disable-next-line
  }, [user]);

  const loadDashboardData = async () => {
    try {
      const api = "http://localhost:5001/api";
      const [ordersRes, usersRes, moRes, mfRes] = await Promise.all([
        axios.get(`${api}/orders`),
        axios.get(`${api}/users`),
        axios.get(`${api}/stats/orders-per-month`),
        axios.get(`${api}/stats/finance-per-month`)
      ]);
      setOrders(ordersRes.data || []);
      setUsers(usersRes.data || []);
      setMonthlyOrders(moRes.data || []);
      setMonthlyFinancials(mfRes.data || []);
    } catch (err) {
      console.error("Dashboard load error", err);
      alert("Failed to load dashboard");
    }
  };

  const totalOrders = orders.length;
  const totalIncome = monthlyFinancials.reduce((s, m) => s + (m.income || 0), 0);
  const totalOutcome = monthlyFinancials.reduce((s, m) => s + (m.outcome || 0), 0);
  const balance = totalIncome - totalOutcome;

  // Calculate dashboard stats
  const stats = {
    totalRevenue: totalIncome,
    totalProducts: 0, // You can fetch this from products API
    totalClients: users.length,
    loyaltyRate: 78,
    monthlyRevenue: monthlyFinancials.length > 0 
      ? monthlyFinancials[monthlyFinancials.length - 1].income || 0 
      : 0
  };

  // Recent activities data
  const recentActivities = [
    { id: 1, user: "Francisco Gibbs", action: "created invoice", invoice: "PQ-449TC", time: "Today, 12:26PM" },
    { id: 2, user: "Juni Now", action: "paid invoice", invoice: "JL-34328", time: "Today, 11:45AM" },
    { id: 3, user: "System", action: "reminder sent to", client: "Chester Corp", invoice: "JL-34328", time: "Yesterday, 3:30PM" },
  ];

  // Recent invoices data (from orders)
  const recentInvoices = orders.slice(0, 5).map(order => ({
    id: `#${order._id.slice(-8)}`,
    date: new Date(order.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
    client: order.userName || 'Guest',
    amount: `Rs. ${order.totalAmount?.toFixed(2) || '0.00'}`,

    status: order.status || 'Pending'
  }));

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <FiMenu />
          </button>
          <h1>SWAG <span className="admin-text">Dashboard</span></h1>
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
            <h2><span className="logo-highlight">SWAG</span> Admin</h2>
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
            </ul>
          </nav>
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={() => { logout(); navigate("/auth"); }}>
              <FiLogOut /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content - Dashboard */}
        <main className="admin-main">
          {/* Stats Cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                <FiDollarSign />
              </div>
              <div className="stat-info">
                <h3>Total Revenue</h3>
                <p className="stat-value">Rs. {(stats.totalRevenue / 1000).toFixed(1)}k</p>
                <p className="stat-change">+Rs. {(stats.totalRevenue * 0.1).toFixed(1)}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                <FiShoppingCart />
              </div>
              <div className="stat-info">
                <h3>Total Orders</h3>
                <p className="stat-value">{totalOrders}</p>
                <p className="stat-change">+${(totalOrders * 10).toFixed(1)}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
                <FiUsers />
              </div>
              <div className="stat-info">
                <h3>Total Clients</h3>
                <p className="stat-value">{stats.totalClients}</p>
                <p className="stat-change">+${(stats.totalClients * 5).toFixed(1)}</p>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                <FiActivity />
              </div>
              <div className="stat-info">
                <h3>Loyalty Rate</h3>
                <p className="stat-value">{stats.loyaltyRate}%</p>
                <p className="stat-change">+$8.9</p>
              </div>
            </div>
          </div>

          <div className="content-grid">
            {/* Left Column */}
            <div className="left-column">
              {/* Financial Charts */}
              <div className="card">
                <div className="card-header">
                  <h3>Monthly Revenue</h3>
                  <select className="chart-filter">
                    <option>This Month</option>
                    <option>Last Month</option>
                    <option>Last 6 Months</option>
                  </select>
                </div>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={monthlyFinancials}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                      <XAxis dataKey="month" stroke="#718096" fontSize={12} />
                      <YAxis stroke="#718096" fontSize={12} />
                      <Tooltip />
                      <Line 
                        type="monotone" 
                        dataKey="income" 
                        stroke="#667eea" 
                        strokeWidth={3}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-footer">
                  <div className="revenue-total">
                    <span className="revenue-label">Current Month</span>
                    <span className="revenue-value">${stats.monthlyRevenue.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="card">
                <div className="card-header">
                  <h3>Financial Summary</h3>
                </div>
                <div className="financial-summary">
                  <div className="financial-item">
                    <div className="financial-label">
                      <FiTrendingUp /> Total Income
                    </div>
                    <div className="financial-value income">${totalIncome.toFixed(2)}</div>
                  </div>
                  <div className="financial-item">
                    <div className="financial-label">
                      <FiTrendingUp /> Total Outcome
                    </div>
                    <div className="financial-value outcome">${totalOutcome.toFixed(2)}</div>
                  </div>
                  <div className="financial-item total">
                    <div className="financial-label">
                      <FiBarChart2 /> Net Balance
                    </div>
                    <div className="financial-value balance">${balance.toFixed(2)}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="right-column">
              {/* Recent Activities */}
              <div className="card">
                <div className="card-header">
                  <h3>Recent Activities</h3>
                </div>
                <div className="activities-list">
                  {recentActivities.map(activity => (
                    <div key={activity.id} className="activity-item">
                      <div className="activity-avatar">
                        {activity.user.charAt(0)}
                      </div>
                      <div className="activity-details">
                        <p>
                          <strong>{activity.user}</strong> {activity.action} 
                          {activity.invoice && <span className="invoice-tag"> {activity.invoice}</span>}
                          {activity.client && <> to <strong>{activity.client}</strong></>}
                        </p>
                        <span className="activity-time">{activity.time}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Orders Chart */}
              <div className="card">
                <div className="card-header">
                  <h3>Orders Overview</h3>
                </div>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={monthlyOrders}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                      <XAxis dataKey="month" stroke="#718096" fontSize={12} />
                      <YAxis stroke="#718096" fontSize={12} />
                      <Tooltip />
                      <Area 
                        type="monotone" 
                        dataKey="orders" 
                        stroke="#4facfe" 
                        fill="url(#colorOrders)" 
                        strokeWidth={2}
                      />
                      <defs>
                        <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4facfe" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#4facfe" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Income vs Outcome Chart */}
          <div className="card">
            <div className="card-header">
              <h3>💰 Income vs Outcome</h3>
            </div>
            <div className="chart-container-large">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={monthlyFinancials}>
                  <XAxis dataKey="month" stroke="#718096" />
                  <YAxis stroke="#718096" />
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#28a745"
                    strokeWidth={2}
                    fill="rgba(40, 167, 69, 0.1)"
                    name="Income"
                  />
                  <Area
                    type="monotone"
                    dataKey="outcome"
                    stroke="#dc3545"
                    strokeWidth={2}
                    fill="rgba(220, 53, 69, 0.1)"
                    name="Outcome"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Users and Recent Invoices */}
          <div className="content-grid">
            {/* Users Table */}
            <div className="card">
              <div className="card-header">
                <h3>👥 Registered Users ({users.length})</h3>
              </div>
              <div className="users-table-container">
                <table className="users-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Joined</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u._id}>
                        <td>
                          <div className="user-info">
                            <div className="user-avatar">
                              {u.name?.charAt(0) || 'U'}
                            </div>
                            <span>{u.name || 'Anonymous'}</span>
                          </div>
                        </td>
                        <td>{u.email}</td>
                        <td>{new Date(u.createdAt || Date.now()).toLocaleDateString()}</td>
                        <td>
                          <span className="status-badge active">Active</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Invoices */}
            <div className="card">
              <div className="card-header">
                <h3>Recent Invoices</h3>
                <button className="view-all">View All</button>
              </div>
              <div className="invoices-table">
                <table>
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Date Created</th>
                      <th>Client</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentInvoices.map(invoice => (
                      <tr key={invoice.id}>
                        <td><span className="invoice-id">{invoice.id}</span></td>
                        <td>{invoice.date}</td>
                        <td>{invoice.client}</td>
                        <td className="amount">{invoice.amount}</td>
                        <td>
                          <span className={`status-badge ${invoice.status.toLowerCase()}`}>
                            {invoice.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}