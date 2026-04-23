import React from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Chatbot from "./components/Chatbot";

import Home from "./pages/Home";
import OrderPage from "./pages/OrderPage";
import CartPage from "./pages/CartPage";
import PaymentFromCart from "./pages/PaymentFromCart";
import Collection from "./pages/Collection";
import AboutPage from "./pages/AboutPage";
import AuthPage from "./pages/AuthPage";
import AdminDashboard from "./pages/AdminDashboard";
import MyOrdersPage from "./pages/MyOrdersPage";
import TrackOrderPage from "./pages/TrackOrderPage";
import OffersPage from "./pages/OffersPage";
import QRScanPage from "./pages/QRScanPage";

// ✅ Protected Route Components
function AdminRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return null;
  }
  if (!user || user.email !== "admin@swag.com") {
    return <Navigate to="/auth" replace />;
  }
  return children;
}

function CustomerRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return null;
  }
  if (user && user.email === "admin@swag.com") {
    return <Navigate to="/admin-dashboard" replace />;
  }
  return children;
}

function LoggedInCustomerRoute({ children }) {
  const { user, authLoading } = useAuth();
  if (authLoading) {
    return null;
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  if (user.email === "admin@swag.com") {
    return <Navigate to="/admin-dashboard" replace />;
  }
  return children;
}

function AppContent() {
  const location = useLocation();

  // Hide Navbar and Chatbot on admin-like pages and scan pages
  const hideForAdminPages = location.pathname.startsWith("/admin-dashboard") || 
                            location.pathname.startsWith("/auth") ||
                            location.pathname.startsWith("/scan");

  return (
    <>
      {!hideForAdminPages && <Navbar />}
      <Routes>
        {/* Customer Routes */}
        <Route path="/" element={<CustomerRoute><Home /></CustomerRoute>} />
        <Route path="/collection" element={<CustomerRoute><Collection /></CustomerRoute>} />
        <Route path="/about" element={<CustomerRoute><AboutPage /></CustomerRoute>} />
        <Route path="/offers" element={<CustomerRoute><OffersPage /></CustomerRoute>} />
        <Route path="/order/:id" element={<CustomerRoute><OrderPage /></CustomerRoute>} />
        <Route path="/my-orders" element={<LoggedInCustomerRoute><MyOrdersPage /></LoggedInCustomerRoute>} />
        <Route path="/track-order" element={<CustomerRoute><TrackOrderPage /></CustomerRoute>} />
        <Route path="/track-order/:orderId" element={<CustomerRoute><TrackOrderPage /></CustomerRoute>} />
        <Route path="/cart" element={<CustomerRoute><CartPage /></CustomerRoute>} />
        <Route path="/payment-from-cart" element={<LoggedInCustomerRoute><PaymentFromCart /></LoggedInCustomerRoute>} />

        {/* Auth Route */}
        <Route path="/auth" element={<AuthPage />} />

        {/* QR Code Scan Route - Public */}
        <Route path="/scan/:productId" element={<QRScanPage />} />

        {/* Admin Routes - All under AdminDashboard */}
        <Route path="/admin-dashboard/*" element={
          <AdminRoute>
            <AdminDashboard />
          </AdminRoute>
        } />

        {/* Redirect old routes to new admin dashboard */}
        <Route path="/admin" element={<Navigate to="/admin-dashboard/overview" replace />} />
        <Route path="/dashboard" element={<Navigate to="/admin-dashboard/overview" replace />} />
        <Route path="/inventory" element={<Navigate to="/admin-dashboard/inventory" replace />} />
        <Route path="/orders" element={<Navigate to="/admin-dashboard/orders" replace />} />
        <Route path="/finance" element={<Navigate to="/admin-dashboard/finance" replace />} />
        <Route path="/reviews" element={<Navigate to="/admin-dashboard/reviews" replace />} />
      </Routes>

      {!hideForAdminPages && <Chatbot />}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <Router>
          <AppContent />
        </Router>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
