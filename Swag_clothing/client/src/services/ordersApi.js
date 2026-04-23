import { axiosInstance as axios } from "../context/AuthContext";

const ORDERS_PATH = "/orders";

const unwrap = (response) => response?.data?.data ?? response?.data ?? null;

const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();
  return query ? `?${query}` : "";
};

export const ordersApi = {
  list: async (params = {}) => unwrap(await axios.get(`${ORDERS_PATH}${buildQueryString(params)}`)),
  getById: async (id) => unwrap(await axios.get(`${ORDERS_PATH}/${id}`)),
  trackByOrderId: async (orderId) => unwrap(await axios.get(`${ORDERS_PATH}/track/${orderId}`)),
  create: async (payload) => unwrap(await axios.post(ORDERS_PATH, payload)),
  update: async (id, payload) => unwrap(await axios.put(`${ORDERS_PATH}/${id}`, payload)),
  updateStatus: async (id, status, changedBy = "admin") => unwrap(await axios.patch(`${ORDERS_PATH}/${id}/status`, { status, changedBy })),
  updatePayment: async (id, paymentStatus) => unwrap(await axios.patch(`${ORDERS_PATH}/${id}/payment`, { paymentStatus })),
  updateTracking: async (id, trackingStatus, updatedBy = "admin") => unwrap(await axios.patch(`${ORDERS_PATH}/${id}/tracking`, { trackingStatus, updatedBy })),
  addNote: async (id, note, addedBy = "admin") => unwrap(await axios.post(`${ORDERS_PATH}/${id}/notes`, { note, addedBy })),
  cancelOrder: async (id, reason = "Customer cancelled order") => unwrap(await axios.patch(`${ORDERS_PATH}/${id}/cancel`, { reason })),
  myOrders: async () => unwrap(await axios.get(`${ORDERS_PATH}/my-orders`)),
  bulkUpdate: async (payload) => unwrap(await axios.post(`${ORDERS_PATH}/bulk-update`, payload)),
  remove: async (id) => unwrap(await axios.delete(`${ORDERS_PATH}/${id}`)),
  stats: async () => unwrap(await axios.get(`${ORDERS_PATH}/stats/summary`)),
  exportCsvUrl: (params = {}) => `${axios.defaults.baseURL}${ORDERS_PATH}/export/csv${buildQueryString(params)}`,
  invoiceUrl: (id) => `${axios.defaults.baseURL}${ORDERS_PATH}/${id}/invoice`,
};

export { buildQueryString };