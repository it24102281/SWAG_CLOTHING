/**
 * Main Server Entry Point
 * Express server configuration and initialization
 * Optimized for MongoDB Atlas connection with proper timeout handling
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env'), override: true });

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

// ===== CONFIG IMPORTS =====
const connectDB = require('./config/database');
const { CORS_ORIGINS, REQUEST_LIMIT } = require('./config/constants');
const { PORT } = require('./config/envConfig');

// ===== ROUTE IMPORTS =====
const orderRoutes = require('./routes/orders');
const financeRoutes = require('./routes/finance');
const authRoutes = require('./routes/auth');
const statsRoutes = require('./routes/stats');
const usersRoutes = require('./routes/users');
const clothRoutes = require('./routes/clothes');
const reviewRoutes = require('./routes/reviews');
const financeDashboardRoutes = require('./routes/financeDashboard');
const offerRoutes = require('./routes/offers');
const promoRoutes = require('./routes/promos');
const categoryRoutes = require('./routes/categories');
const inventoryRoutes = require('./routes/inventory');
const qrcodeRoutes = require('./routes/qrcode');
const notificationRoutes = require('./routes/notifications');

const app = express();

// ===== MIDDLEWARE - Register BEFORE routes =====
// Disable x-powered-by header for security
app.disable('x-powered-by');

// Request logging middleware with timing
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const method = req.method.padEnd(6);
    const statusIcon = res.statusCode >= 400 ? '❌' : res.statusCode >= 300 ? '⚠️' : '✅';
    console.log(`${statusIcon} ${method} ${req.path.padEnd(30)} ${res.statusCode} ${duration.toString().padStart(4)}ms`);
  });
  next();
});

// CORS configuration
app.use(cors({
  origin: CORS_ORIGINS,
  credentials: true
}));

// Body parsers
app.use(express.json({ limit: REQUEST_LIMIT }));
app.use(express.urlencoded({ limit: REQUEST_LIMIT, extended: true }));

// Serve uploaded product images
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ===== REQUEST TIMEOUT CONFIGURATION =====
app.use((req, res, next) => {
  // Longer timeout for large payloads (POST/PUT)
  const timeout = req.method === 'POST' || req.method === 'PUT' ? 90000 : 60000;
  req.setTimeout(timeout);
  res.setTimeout(timeout);
  next();
});

// ===== DATABASE CONNECTION =====
connectDB();

// ===== API ROUTES - Register AFTER middleware =====
app.use('/api/orders', orderRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/clothes', clothRoutes);
app.use('/api/products', clothRoutes); // Alias for products/clothes
app.use('/api/reviews', reviewRoutes);
app.use('/api/finance', financeDashboardRoutes); // A+ analytics: must be BEFORE legacy financeRoutes to catch /dashboard, /insights etc
app.use('/api/finance', financeRoutes); // Legacy CRUD (entries, budget, comprehensive)
app.use('/api/offers', offerRoutes);
app.use('/api/admin/offers', offerRoutes);
app.use('/api/promos', promoRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/qr', qrcodeRoutes);
app.use('/api/notifications', notificationRoutes);

// ===== HEALTH CHECK ROUTE =====
app.get('/', (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const dbStatusText = dbStatus === 1 ? '✅ Connected' : '⚠️ Disconnected';
  
  res.json({
    status: 'online',
    message: '🚀 Swag Clothing API is running',
    database: dbStatusText,
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.path,
    method: req.method
  });
});

// ===== GLOBAL ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  
  // Don't try to send response if headers already sent
  if (res.headersSent) {
    return next(err);
  }

  // Handle MongoDB network errors
  if (err.name === 'MongoNetworkError' || err.message.includes('MongoDB')) {
    return res.status(503).json({
      success: false,
      message: 'Database unavailable',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Database connection error'
    });
  }

  // Handle validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      details: err.message
    });
  }

  // Generic error response
  res.status(err.status || 500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// ===== START SERVER =====
const startServer = async () => {
  try {
    // Wait for MongoDB connection to be ready (max 30 seconds)
    let attempts = 0;
    while (mongoose.connection.readyState !== 1 && attempts < 60) {
      await new Promise(r => setTimeout(r, 500));
      attempts++;
    }

    if (mongoose.connection.readyState === 1) {
      console.log('✅ MongoDB connected successfully');
    } else {
      console.warn('⚠️ MongoDB connection pending, starting server anyway...');
    }

    const server = app.listen(PORT, () => {
      console.log('\n🎯 ═════════════════════════════════════');
      console.log(`   🚀 Server running on http://localhost:${PORT}`);
      console.log('   📊 Health check: GET http://localhost:' + PORT);
      console.log('   🗄️  Database: MongoDB Compass (Local)');
      console.log('   📍 Connection: mongodb://localhost:27017/SWAG_CLOTHINGX');
      console.log('   ⚡ Connection Pool: 2-10 connections');
      console.log('═════════════════════════════════════\n');
    });

    // Graceful shutdown on SIGTERM
    process.on('SIGTERM', () => {
      console.log('\n⚠️ SIGTERM received - shutting down gracefully...');
      server.close(() => {
        console.log('✅ Server closed');
        mongoose.connection.close();
        process.exit(0);
      });
    });

    // Handle server errors
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use`);
        console.error('   Kill existing process or use different port');
        process.exit(1);
      } else {
        console.error('❌ Server error:', err);
      }
    });

  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
};

// Handle unhandled rejections
process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Promise Rejection:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

// Start server
startServer();

module.exports = app;