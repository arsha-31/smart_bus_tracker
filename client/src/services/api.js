import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Global response error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error?.response?.data || error);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login:    (data) => api.post('/auth/login', data),
  getMe:    ()     => api.get('/auth/me'),
  updateProfile: (data) => api.put('/auth/profile', data),
  getUsers: (params) => api.get('/auth/users', { params }),
  updateUser: (id, data) => api.put(`/auth/users/${id}`, data),
};

// ── Buses ─────────────────────────────────────────────────────────────────────
export const busAPI = {
  getAll:  ()     => api.get('/buses'),
  getLive: ()     => api.get('/buses/live'),
  getById: (id)   => api.get(`/buses/${id}`),
  create:  (data) => api.post('/buses', data),
  update:  (id, data) => api.put(`/buses/${id}`, data),
  delete:  (id)   => api.delete(`/buses/${id}`),
};

// ── Routes ────────────────────────────────────────────────────────────────────
export const routeAPI = {
  getAll:  ()     => api.get('/routes'),
  getById: (id)   => api.get(`/routes/${id}`),
  create:  (data) => api.post('/routes', data),
  update:  (id, data) => api.put(`/routes/${id}`, data),
  delete:  (id)   => api.delete(`/routes/${id}`),
};

// ── Trips ─────────────────────────────────────────────────────────────────────
export const tripAPI = {
  getAll:       (params) => api.get('/trips', { params }),
  getById:      (id)     => api.get(`/trips/${id}`),
  create:       (data)   => api.post('/trips', data),
  startTrip:    (id)     => api.put(`/trips/${id}/start`),
  endTrip:      (id)     => api.put(`/trips/${id}/end`),
  getMyActive:  ()       => api.get('/trips/my-active'),
  updateOccupancy: (id, occupancy) => api.put(`/trips/${id}/occupancy`, { occupancy }),
};

// ── Locations ─────────────────────────────────────────────────────────────────
export const locationAPI = {
  getLive:      ()            => api.get('/locations/live'),
  saveLocation: (data)        => api.post('/locations', data),
  getHistory:   (busId, params) => api.get(`/locations/${busId}`, { params }),
};

// ── Stats ──────────────────────────────────────────────────────────────────────
export const statsAPI = {
  get: () => api.get('/stats'),
};

export default api;
