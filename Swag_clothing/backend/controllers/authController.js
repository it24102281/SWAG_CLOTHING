/**
 * Auth Controller
 * Handles HTTP requests related to authentication
 * Uses AuthService for business logic
 */

const authService = require('../services/authService');
const { sendSuccess, sendError } = require('../utils/responseHandler');
const { HTTP_STATUS } = require('../config/constants');

/**
 * Register a new user
 */
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    // Validate required fields
    if (!name || !email || !password) {
      console.error('[REGISTER] Missing fields:', { hasName: !!name, hasEmail: !!email, hasPassword: !!password });
      return sendError(res, 'Name, email, and password are required', HTTP_STATUS.BAD_REQUEST);
    }

    console.log('[REGISTER] Attempting registration for:', email);
    const result = await authService.registerUser(name, email, password);
    console.log('[REGISTER] ✅ Registration successful for:', email);
    return sendSuccess(res, result, 'User registered successfully', HTTP_STATUS.CREATED);
  } catch (err) {
    console.error('[REGISTER] ❌ Error:', err.message);
    return sendError(res, err.message, HTTP_STATUS.BAD_REQUEST);
  }
};

/**
 * Login user
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Validate required fields
    if (!email || !password) {
      console.error('[LOGIN] Missing email or password:', { hasEmail: !!email, hasPassword: !!password });
      return sendError(res, 'Email and password are required', HTTP_STATUS.BAD_REQUEST);
    }

    console.log('[LOGIN] Attempting login for:', email);
    const result = await authService.loginUser(email, password);
    console.log('[LOGIN] ✅ Login successful for:', email);
    return sendSuccess(res, result, 'Login successful', HTTP_STATUS.OK);
  } catch (err) {
    console.error('[LOGIN] ❌ Error:', err.message);
    return sendError(res, err.message, HTTP_STATUS.BAD_REQUEST);
  }
};

/**
 * Get current user (protected route)
 */
const getMe = async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
      return sendError(res, 'No authorization header', HTTP_STATUS.UNAUTHORIZED);
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    const user = await authService.getUserFromToken(token);
    return sendSuccess(res, user, 'User fetched successfully', HTTP_STATUS.OK);
  } catch (err) {
    return sendError(res, err.message, HTTP_STATUS.UNAUTHORIZED);
  }
};

module.exports = {
  register,
  login,
  getMe
};
