import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { FiBell as FiBellIcon, FiUser, FiShoppingCart } from "react-icons/fi";
import { notificationsApi } from "../services/notificationsApi";
import "./Navbar.css";

function Navbar() {
  const { items } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  // Dropdown states
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  
  // Refs for dropdown clickaway detection
  const userDropdownRef = useRef(null);
  const notificationDropdownRef = useRef(null);

  const totalCount = items.reduce((sum, it) => sum + it.quantity, 0);
  const isCustomer = !!user && user.email !== "admin@swag.com";

  // Fetch notifications when dropdown opens
  const fetchNotifications = async () => {
    try {
      setNotificationsLoading(true);
      const data = await notificationsApi.getNotifications(10, 0, false);
      const unreadData = await notificationsApi.getUnreadCount();
      setNotifications(data || []);
      setUnreadCount(unreadData || 0);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setNotificationsLoading(false);
    }
  };

  // Handle notification bell click
  const handleNotificationClick = () => {
    setShowNotificationDropdown(!showNotificationDropdown);
    setShowUserDropdown(false);
    
    if (!showNotificationDropdown) {
      fetchNotifications();
    }
  };

  // Handle user profile click
  const handleUserClick = () => {
    setShowUserDropdown(!showUserDropdown);
    setShowNotificationDropdown(false);
  };

  // Handle notification click to mark as read
  const handleNotificationOpen = async (notification) => {
    if (notification._id && !notification.isRead) {
      try {
        await notificationsApi.markAsRead(notification._id);
        // Update local state
        setNotifications(notif => 
          notif.map(n => n._id === notification._id ? { ...n, isRead: true } : n)
        );
        setUnreadCount(Math.max(0, unreadCount - 1));
      } catch (err) {
        console.error("Failed to mark notification as read:", err);
      }
    }
  };

  // Handle logout
  const handleLogout = () => {
    logout();
    setShowUserDropdown(false);
    navigate("/");
  };

  // Handle settings navigation
  const handleSettings = () => {
    setShowUserDropdown(false);
    // TODO: Create Settings page and update route to: navigate("/settings");
    // For now, navigate to My Orders (user will add Settings page later)
    navigate("/my-orders");
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target)) {
        setShowUserDropdown(false);
      }
      if (notificationDropdownRef.current && !notificationDropdownRef.current.contains(event.target)) {
        setShowNotificationDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <nav className="navbar">
      <h1 className="logo">Swag</h1>

      <ul className="nav-links">
        <li><Link to="/">Home</Link></li>
        <li><Link to="/collection">Collection</Link></li>
        <li><Link to="/about">About</Link></li>
        <li><Link to="/offers">Offers</Link></li>
        {isCustomer && <li><Link to="/my-orders">My Orders</Link></li>}
      </ul>

      <div className="nav-icons">
        {/* Notification Bell - replaces search */}
        {user && isCustomer && (
          <div className="notification-wrapper" ref={notificationDropdownRef}>
            <button 
              className="icon notification-bell"
              onClick={handleNotificationClick}
              title="Notifications"
              type="button"
            >
              <FiBellIcon size={22} style={{ display: 'block' }} />
              {unreadCount > 0 && (
                <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotificationDropdown && (
              <div className="notification-dropdown">
                <div className="dropdown-header">
                  <h3>Notifications</h3>
                  {unreadCount > 0 && (
                    <button 
                      className="mark-all-read-btn"
                      onClick={async () => {
                        await notificationsApi.markAllAsRead();
                        fetchNotifications();
                      }}
                    >
                      Mark all as read
                    </button>
                  )}
                </div>

                <div className="notification-list">
                  {notificationsLoading ? (
                    <p className="empty-message">Loading...</p>
                  ) : notifications.length === 0 ? (
                    <p className="empty-message">No notifications</p>
                  ) : (
                    notifications.map((notif) => (
                      <div 
                        key={notif._id}
                        className={`notification-item ${notif.isRead ? 'read' : 'unread'}`}
                        onClick={() => handleNotificationOpen(notif)}
                      >
                        <div className="notification-content">
                          <p className="notification-title">{notif.title}</p>
                          <p className="notification-message">{notif.message}</p>
                          <p className="notification-time">
                            {new Date(notif.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        {!notif.isRead && <div className="unread-indicator"></div>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {user ? (
          <div className="user-dropdown-wrapper" ref={userDropdownRef}>
            <button 
              className="icon profile-icon-btn"
              onClick={handleUserClick}
              title="Profile"
              type="button"
            >
              <FiUser size={22} style={{ display: 'block' }} />
            </button>

            {/* User Profile Dropdown */}
            {showUserDropdown && (
              <div className="user-dropdown">
                <div className="dropdown-header">
                  <p className="user-name">{user.name}</p>
                </div>
                
                <div className="dropdown-divider"></div>

                <button 
                  className="dropdown-item"
                  onClick={handleSettings}
                >
                  Settings
                </button>

                <div className="dropdown-divider"></div>

                <button 
                  className="dropdown-item logout-item"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link to="/auth" className="auth-btn">Sign In / Register</Link>
        )}

        <div className="cart-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Link to="/cart" className="icon" title="Cart">
            <FiShoppingCart size={22} style={{ display: 'block' }} />
            {totalCount > 0 && <span className="cart-count">{totalCount}</span>}
          </Link>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
