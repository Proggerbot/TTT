import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

export default api;

// Auth API
export const authAPI = {
  register: (data: { email: string; password: string; name: string; phone?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  googleSession: (sessionId: string) =>
    api.post('/auth/google/session', { session_id: sessionId }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  updateProfile: (data: any) => api.put('/auth/profile', data),
  sendVerificationCode: (data: { type: 'email' | 'phone'; target?: string }) =>
    api.post('/auth/send-code', data),
  verifyCode: (data: { code: string; type: 'email' | 'phone' }) =>
    api.post('/auth/verify-code', data),
  getVerificationStatus: () => api.get('/auth/verification-status'),
};

// Categories API
export const categoriesAPI = {
  getAll: () => api.get('/categories'),
  create: (data: any) => api.post('/categories', data),
  update: (id: string, data: any) => api.put(`/categories/${id}`, data),
  delete: (id: string) => api.delete(`/categories/${id}`),
};

// Products API
export const productsAPI = {
  getAll: (params?: any) => api.get('/products', { params }),
  search: (params: any) => api.get('/products/search', { params }),
  getTrending: () => api.get('/products/trending'),
  getRecent: (limit?: number, user_lat?: number | null, user_lng?: number | null) =>
    api.get('/products/recent', { params: { limit, user_lat: user_lat ?? undefined, user_lng: user_lng ?? undefined } }),
  getById: (id: string, params?: { user_lat?: number; user_lng?: number }) => 
    api.get(`/products/${id}`, { params }),
  create: (data: any) => api.post('/products', data),
  update: (id: string, data: any) => api.put(`/products/${id}`, data),
  delete: (id: string) => api.delete(`/products/${id}`),
  like: (id: string) => api.post(`/products/${id}/like`),
};

// Stores API
export const storesAPI = {
  getAll: (params?: any) => api.get('/stores', { params }),
  getById: (id: string) => api.get(`/stores/${id}`),
  getMy: () => api.get('/stores/my'),
  getMyStats: () => api.get('/stores/my/stats'),
  register: (data: any) => api.post('/stores/register', data),
  updateMy: (data: any) => api.put('/stores/my', data),
  getProducts: (id: string, params?: any) => api.get(`/stores/${id}/products`, { params }),
  recordCall: (id: string) => api.post(`/stores/${id}/call`),
  getNearby: (params: { user_lat: number; user_lng: number; limit?: number; max_distance_km?: number; category?: string }) =>
    api.get('/stores/nearby', { params }),
};

// Favorites API
export const favoritesAPI = {
  getAll: (user_lat?: number | null, user_lng?: number | null) =>
    api.get('/favorites', { params: { user_lat: user_lat ?? undefined, user_lng: user_lng ?? undefined } }),
  add: (data: { item_id: string; item_type: 'product' | 'store' }) =>
    api.post('/favorites', data),
  remove: (itemType: string, itemId: string) =>
    api.delete(`/favorites/${itemType}/${itemId}`),
};

// Subscriptions API
export const subscriptionsAPI = {
  getAll: () => api.get('/subscriptions'),
  create: (data: any) => api.post('/subscriptions', data),
  delete: (id: string) => api.delete(`/subscriptions/${id}`),
};

// Reviews API
export const reviewsAPI = {
  getForStore: (storeId: string, params?: any) =>
    api.get(`/stores/${storeId}/reviews`, { params }),
  getMy: () => api.get('/reviews/my'),
  create: (data: any) => api.post('/reviews', data),
};

// Search History API
export const searchHistoryAPI = {
  get: (limit?: number) => api.get('/search-history', { params: { limit } }),
  clear: () => api.delete('/search-history'),
};

// Notifications API
export const notificationsAPI = {
  getAll: (params?: any) => api.get('/notifications', { params }),
  markRead: (id: string) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

// Promotions API
export const promotionsAPI = {
  getActive: (params?: any) => api.get('/promotions', { params }),
  create: (data: any) => api.post('/promotions', data),
  delete: (id: string) => api.delete(`/promotions/${id}`),
};

// Reports API
export const reportsAPI = {
  reportPrice: (data: any) => api.post('/price-reports', data),
  reportAvailability: (data: any) => api.post('/availability-reports', data),
};

// Admin API
export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getPendingStores: () => api.get('/admin/stores/pending'),
  getStores: (params?: any) => api.get('/admin/stores', { params }),
  getStoreDetail: (id: string) => api.get(`/admin/stores/${id}/detail`),
  getStoreHistory: (id: string) => api.get(`/admin/stores/${id}/history`),
  verifyStore: (id: string, comment?: string) =>
    api.put(`/admin/stores/${id}/verify`, null, { params: { comment: comment || undefined } }),
  rejectStore: (id: string, reason: string) =>
    api.put(`/admin/stores/${id}/reject`, null, { params: { reason } }),
  blockStore: (id: string, reason?: string) =>
    api.put(`/admin/stores/${id}/block`, null, { params: { reason: reason || undefined } }),
  addComment: (id: string, comment: string) =>
    api.put(`/admin/stores/${id}/comment`, null, { params: { comment } }),
  getUsers: (params?: any) => api.get('/admin/users', { params }),
  updateUserRole: (id: string, role: string) =>
    api.put(`/admin/users/${id}/role`, null, { params: { role } }),
  getReviews: (params?: any) => api.get('/admin/reviews', { params }),
  deleteReview: (id: string) => api.delete(`/admin/reviews/${id}`),
  // Product moderation
  getProducts: (params?: any) => api.get('/admin/products', { params }),
  getProductDetail: (id: string) => api.get(`/admin/products/${id}/detail`),
  unpublishProduct: (id: string, reason: string) =>
    api.put(`/admin/products/${id}/unpublish`, null, { params: { reason } }),
  publishProduct: (id: string) => api.put(`/admin/products/${id}/publish`),
  deleteProduct: (id: string, reason?: string) =>
    api.delete(`/admin/products/${id}`, { params: { reason: reason || undefined } }),
  notifyStoreAboutProduct: (id: string, message: string) =>
    api.post(`/admin/products/${id}/notify`, null, { params: { message } }),
};

// Wishlist API
export const wishlistAPI = {
  getCityWishlist: (limit?: number) => api.get('/wishlist', { params: { limit } }),
};
