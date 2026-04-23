/**
 * Application Constants
 */

module.exports = {
  JWT_SECRET: process.env.JWT_SECRET || 'swag_clothing_secret_key_2024',
  JWT_EXPIRY: '7d',
  
  // CORS Configuration
  CORS_ORIGINS: [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5001'
  ],
  
  // Request limits
  REQUEST_LIMIT: '10mb',
  
  // Error messages
  ERRORS: {
    INVALID_CREDENTIALS: 'Invalid credentials',
    EMAIL_ALREADY_USED: 'Email already used',
    ALL_FIELDS_REQUIRED: 'All fields required',
    USER_NOT_FOUND: 'User not found',
    UNAUTHORIZED: 'Unauthorized access',
    SERVER_ERROR: 'Server error'
  },
  
  // Success messages
  SUCCESS: {
    LOGIN_SUCCESS: 'Login successful',
    REGISTER_SUCCESS: 'User registered successfully',
    UPDATE_SUCCESS: 'Updated successfully',
    DELETE_SUCCESS: 'Deleted successfully'
  },
  
  // HTTP Status Codes
  HTTP_STATUS: {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    SERVER_ERROR: 500
  }
};
