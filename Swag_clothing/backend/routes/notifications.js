const express = require("express");
const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
} = require("../controllers/notificationController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// All notification routes require authentication
router.use(protect);

/**
 * GET /api/notifications - Get all notifications for logged-in customer
 * Query params: limit, skip, unreadOnly
 */
router.get("/", getNotifications);

/**
 * GET /api/notifications/unread/count - Get unread notification count
 */
router.get("/unread/count", getUnreadCount);

/**
 * PATCH /api/notifications/:notificationId/read - Mark single notification as read
 */
router.patch("/:notificationId/read", markAsRead);

/**
 * PATCH /api/notifications/read/all - Mark all notifications as read
 */
router.patch("/read/all", markAllAsRead);

/**
 * DELETE /api/notifications/:notificationId - Delete single notification
 */
router.delete("/:notificationId", deleteNotification);

/**
 * DELETE /api/notifications - Delete all notifications
 */
router.delete("/", clearAllNotifications);

module.exports = router;
