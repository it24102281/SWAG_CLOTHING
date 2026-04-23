/**
 * Base Service
 * Common service patterns and utilities
 */

class BaseService {
  /**
   * Handle errors consistently
   */
  handleError(error) {
    console.error('Service Error:', error.message);
    throw error;
  }

  /**
   * Validate if ID is valid MongoDB ObjectId
   */
  isValidObjectId(id) {
    return /^[0-9a-fA-F]{24}$/.test(id);
  }
}

module.exports = BaseService;
