// middleware/authMiddleware.js
// MVC Layer: Middleware (sits between Route and Controller)
// Verifies JWT Bearer token on protected routes

const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "your_jwt_secret";

/**
 * protect – JWT Authentication Middleware
 * Reads the Authorization header, verifies the token,
 * and attaches the decoded user to req.user
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "No token provided. Access denied." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Attach user to request (without password)
    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found. Invalid token." });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

/**
 * adminOnly – Restricts route to admin email only
 * Must be used AFTER protect middleware
 */
const adminOnly = (req, res, next) => {
  if (req.user && (req.user.email === "admin@swag.com" || req.user.role === "admin")) {
    next();
  } else {
    res.status(403).json({ message: "Admin access required." });
  }
};

/**
 * isAdmin – Alias for adminOnly (same functionality)
 * Restricts route to admin email only
 * Must be used AFTER protect middleware
 */
const isAdmin = adminOnly;

module.exports = { protect, adminOnly, isAdmin };
