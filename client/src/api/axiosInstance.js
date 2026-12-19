import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// REQUEST INTERCEPTOR: Automatically attach JWT Bearer token if operator is logged in
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('lms_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// RESPONSE INTERCEPTOR: Automatically handle expired/invalid 401 sessions globally
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Ignore 401 on the login endpoint itself (that just means wrong username/password)
    if (status === 401 && !requestUrl.includes('/auth/login')) {
      localStorage.removeItem('lms_token');
      localStorage.removeItem('lms_user');
      // Notify AuthContext (built in Phase 11) to log out and redirect cleanly
      window.dispatchEvent(new Event('lms:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;