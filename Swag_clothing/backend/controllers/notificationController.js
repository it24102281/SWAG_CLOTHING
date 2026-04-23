const Notification = require("../models/Notification");
const Order = require("../models/Order");
const { sendSuccess, sendError } = require("../utils/responseHandler");

/**
 * Get all notifications for logged-in customer
 */
const getNotifications = async (req, res) => {
  try {
    const customerId = req.user?._id;
    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const { limit = 10, skip = 0, unreadOnly = false } = req.query;

    const query = { userId: customerId };
    if (unreadOnly === "true") {
      query.isRead = false;
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(skip))
      .populate("relatedOrderId", "orderId orderStatus totalAmount")
      .lean();

    const total = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({
      userId: customerId,
      isRead: false,
    });

    return sendSuccess(res, {
      notifications,
      total,
      unreadCount,
      limit: Number(limit),
      skip: Number(skip),
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return sendError(res, error.message || "Failed to fetch notifications");
  }
};

/**
 * Get unread count only
 */
const getUnreadCount = async (req, res) => {
  try {
    const customerId = req.user?._id;
    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const unreadCount = await Notification.countDocuments({
      userId: customerId,
      isRead: false,
    });

    return sendSuccess(res, { unreadCount });
  } catch (error) {
    console.error("Error fetching unread count:", error);
    return sendError(res, error.message || "Failed to fetch unread count");
  }
};

/**
 * Mark notification as read
 */
const markAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const customerId = req.user?._id;

    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, userId: customerId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return sendError(res, "Notification not found", 404);
    }

    return sendSuccess(res, notification, "Notification marked as read");
  } catch (error) {
    console.error("Error marking notification as read:", error);
    return sendError(res, error.message || "Failed to mark as read");
  }
};

/**
 * Mark all notifications as read
 */
const markAllAsRead = async (req, res) => {
  try {
    const customerId = req.user?._id;

    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const result = await Notification.updateMany(
      { userId: customerId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    return sendSuccess(res, result, "All notifications marked as read");
  } catch (error) {
    console.error("Error marking all as read:", error);
    return sendError(res, error.message || "Failed to mark all as read");
  }
};

/**
 * Delete notification
 */
const deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const customerId = req.user?._id;

    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const notification = await Notification.findOneAndDelete({
      _id: notificationId,
      userId: customerId,
    });

    if (!notification) {
      return sendError(res, "Notification not found", 404);
    }

    return sendSuccess(res, {}, "Notification deleted");
  } catch (error) {
    console.error("Error deleting notification:", error);
    return sendError(res, error.message || "Failed to delete notification");
  }
};

/**
 * Clear all notifications
 */
const clearAllNotifications = async (req, res) => {
  try {
    const customerId = req.user?._id;

    if (!customerId) {
      return sendError(res, "User not authenticated", 401);
    }

    const result = await Notification.deleteMany({ userId: customerId });

    return sendSuccess(res, result, "All notifications cleared");
  } catch (error) {
    console.error("Error clearing notifications:", error);
    return sendError(res, error.message || "Failed to clear notifications");
  }
};

/**
 * Internal: Create notification for customer (called from order updates)
 */
const createNotification = async (customerId, data) => {
  try {
    const notification = new Notification({
      userId: customerId,
      relatedOrderId: data.orderId || null,
      relatedProductId: data.relatedProductId || null,
      orderNumber: data.orderNumber || "",
      type: data.type || "general",
      title: data.title,
      message: data.message,
      actionType: data.actionType || null,
      actionLabel: data.actionLabel || null,
    });

    await notification.save();
    return notification;
  } catch (error) {
    console.error("Error creating notification:", error);
    return null;
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  createNotification,
};
