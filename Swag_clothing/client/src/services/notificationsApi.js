import { axiosInstance as axios } from "../context/AuthContext";

const NOTIFICATIONS_PATH = "/notifications";

const unwrap = (response) => response?.data?.data ?? response?.data ?? null;

export const notificationsApi = {
  // Get all notifications for logged-in customer
  getNotifications: async (limit = 10, skip = 0, unreadOnly = false) =>
    unwrap(await axios.get(NOTIFICATIONS_PATH, {
      params: { limit, skip, unreadOnly }
    })),

  // Get unread notification count only
  getUnreadCount: async () =>
    unwrap(await axios.get(`${NOTIFICATIONS_PATH}/unread/count`)),

  // Mark single notification as read
  markAsRead: async (notificationId) =>
    unwrap(await axios.patch(`${NOTIFICATIONS_PATH}/${notificationId}/read`)),

  // Mark all notifications as read
  markAllAsRead: async () =>
    unwrap(await axios.patch(`${NOTIFICATIONS_PATH}/read/all`)),

  // Delete single notification
  deleteNotification: async (notificationId) =>
    unwrap(await axios.delete(`${NOTIFICATIONS_PATH}/${notificationId}`)),

  // Delete all notifications
  clearAllNotifications: async () =>
    unwrap(await axios.delete(NOTIFICATIONS_PATH)),
};
