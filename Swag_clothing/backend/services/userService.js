/**
 * User Service
 * Handles user-related business logic
 */

const User = require('../models/User');
const BaseService = require('./baseService');

class UserService extends BaseService {
  /**
   * Get user by ID
   */
  async getUserById(userId) {
    if (!this.isValidObjectId(userId)) {
      throw new Error('Invalid user ID');
    }

    const user = await User.findById(userId).select('-password');
    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  /**
   * Get all users
   */
  async getAllUsers(limit = 10, page = 1) {
    const skip = (page - 1) * limit;
    const users = await User.find()
      .select('-password')
      .limit(limit)
      .skip(skip);

    const total = await User.countDocuments();

    return {
      users,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Update user
   */
  async updateUser(userId, updateData) {
    if (!this.isValidObjectId(userId)) {
      throw new Error('Invalid user ID');
    }

    // Don't allow password updates through this method
    delete updateData.password;

    const user = await User.findByIdAndUpdate(userId, updateData, { new: true }).select('-password');
    if (!user) {
      throw new Error('User not found');
    }

    return user;
  }

  /**
   * Delete user
   */
  async deleteUser(userId) {
    if (!this.isValidObjectId(userId)) {
      throw new Error('Invalid user ID');
    }

    const user = await User.findByIdAndDelete(userId);
    if (!user) {
      throw new Error('User not found');
    }

    return { message: 'User deleted successfully' };
  }
}

module.exports = new UserService();
