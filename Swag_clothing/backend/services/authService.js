/**
 * Auth Service
 * Handles all authentication business logic
 */

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { JWT_SECRET, JWT_EXPIRY } = require('../config/constants');
const { validateEmail, validatePassword, validateRequiredFields } = require('../utils/validators');

class AuthService {
  /**
   * Register a new user
   */
  async registerUser(name, email, password) {
    // Validate input
    if (!validateRequiredFields([name, email, password])) {
      throw new Error('All fields are required');
    }

    if (!validateEmail(email)) {
      throw new Error('Invalid email format');
    }

    if (!validatePassword(password)) {
      throw new Error('Password must be at least 6 characters');
    }

    // Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      throw new Error('Email already in use');
    }

    // Hash password
    const hashed = await bcrypt.hash(password, 10);

    // Create and save user
    const user = new User({ name, email, password: hashed });
    await user.save();

    // Generate token
    const token = this.generateToken(user._id);

    return {
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'user'
      }
    };
  }

  /**
   * Login user
   */
  async loginUser(email, password) {
    // Validate input
    if (!validateRequiredFields([email, password])) {
      throw new Error('Email and password are required');
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    // Generate token
    const token = this.generateToken(user._id);

    return {
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'user'
      }
    };
  }

  /**
   * Verify token and get user data
   */
  async getUserFromToken(token) {
    if (!token) {
      throw new Error('No token provided');
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        throw new Error('User not found');
      }

      return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || 'user'
      };
    } catch (err) {
      throw new Error('Invalid token');
    }
  }

  /**
   * Generate JWT token
   */
  generateToken(userId) {
    return jwt.sign({ id: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRY });
  }
}

module.exports = new AuthService();
