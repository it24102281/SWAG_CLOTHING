/**
 * Order Service
 * Handles order-related business logic
 */

const Order = require('../models/Order');
const BaseService = require('./baseService');

class OrderService extends BaseService {
  /**
   * Create new order
   */
  async createOrder(orderData) {
    const order = new Order(orderData);
    return await order.save();
  }

  /**
   * Get order by ID
   */
  async getOrderById(orderId) {
    if (!this.isValidObjectId(orderId)) {
      throw new Error('Invalid order ID');
    }

    const order = await Order.findById(orderId)
      .populate('user')
      .populate('items.cloth');
    
    if (!order) {
      throw new Error('Order not found');
    }

    return order;
  }

  /**
   * Get user orders
   */
  async getUserOrders(userId, limit = 10, page = 1) {
    if (!this.isValidObjectId(userId)) {
      throw new Error('Invalid user ID');
    }

    const skip = (page - 1) * limit;
    const orders = await Order.find({ user: userId })
      .limit(limit)
      .skip(skip)
      .populate('items.cloth')
      .sort({ createdAt: -1 });

    const total = await Order.countDocuments({ user: userId });

    return {
      orders,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Update order status
   */
  async updateOrderStatus(orderId, status) {
    if (!this.isValidObjectId(orderId)) {
      throw new Error('Invalid order ID');
    }

    const order = await Order.findByIdAndUpdate(
      orderId,
      { status },
      { new: true }
    );

    if (!order) {
      throw new Error('Order not found');
    }

    return order;
  }

  /**
   * Get all orders with filters
   */
  async getAllOrders(filters = {}, limit = 10, page = 1) {
    const skip = (page - 1) * limit;
    const query = {};

    if (filters.status) {
      query.status = filters.status;
    }

    if (filters.userId) {
      query.user = filters.userId;
    }

    const orders = await Order.find(query)
      .limit(limit)
      .skip(skip)
      .populate('user')
      .populate('items.cloth')
      .sort({ createdAt: -1 });

    const total = await Order.countDocuments(query);

    return {
      orders,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    };
  }
}

module.exports = new OrderService();
