/**
 * Response Handler Utility
 * Standardized response formatting for all API endpoints
 */

const { HTTP_STATUS } = require('../config/constants');

class ApiResponse {
  constructor(statusCode, data, message) {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
  }
}

const sendSuccess = (res, data, message = 'Success', statusCode = HTTP_STATUS.OK) => {
  return res.status(statusCode).json(new ApiResponse(statusCode, data, message));
};

const sendError = (res, message = 'Error', statusCode = HTTP_STATUS.SERVER_ERROR, data = null) => {
  return res.status(statusCode).json(new ApiResponse(statusCode, data, message));
};

module.exports = {
  ApiResponse,
  sendSuccess,
  sendError
};
